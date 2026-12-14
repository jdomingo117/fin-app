import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type MutableRefObject } from 'react'
import { useAuth } from './AuthContext'
import { supabase } from '../lib/supabaseClient'
import { BUDGET_ENABLED, BUDGET_METHOD, recoverBudgetCommand, type BudgetAccountActivity, type BudgetCoverage, type BudgetReadState, type Command, type Draft, type Receipt, type Setup, type Snapshot } from '../lib/budgetWorkspace'
import type { BudgetSourcesPage } from '../lib/budgetItems'
import type {AccountScopeIntent,AccountScopePreview} from '../lib/budgetAccountPolicy'
import type {RolloverIntent,RolloverPreview} from '../lib/budgetRollover'
import type {ControlIntent,ControlPreview} from '../lib/budgetControls'
import {isPreparing,historyRequest,type HistoryPreparation,type PreparingWorkspace} from '../lib/budgetHistory'
import {prepareImpact,type ImpactPreparation} from '../lib/budgetImpact'
import type {AssistanceRequest,AssistanceResult} from '../lib/budgetAssistance'
import { useBudgetNavigationGuard, type BudgetNavigationGuard } from '../hooks/useBudgetNavigationGuard'
import { FunctionsFetchError } from '@supabase/supabase-js'

export class BudgetApiError extends Error {
  constructor(message:string,readonly definitive:boolean,readonly code?:string,readonly retryAfter?:number){super(message)}
}
// A refresh that is rate limited waits this long at most before one more try.
const READ_RETRY_LIMIT_SECONDS=65
async function invoke<T>(name:string,body:unknown):Promise<T> {
  const {data,error}=await supabase.functions.invoke(name,{body:body as Record<string,unknown>})
  if(error) {
    const response=error.context instanceof Response?error.context:null
    let detail:{message?:string;code?:string;retry_after?:unknown}|null=null
    try{detail=response?await response.clone().json():null}catch{}
    if(response?.status===429) {
      const wait=Number(detail?.retry_after??response.headers.get('Retry-After'))
      throw new BudgetApiError('Budget had too many requests in the last minute. Wait a minute, then refresh.',true,'rate_limited',Number.isFinite(wait)&&wait>0?wait:undefined)
    }
    const definitive=!!response && ([400,401,403,404,409,413,422].includes(response.status)||detail?.code==='disabled')
    if(name==='query-budget') {
      if(response?.status===403||detail?.code==='disabled')throw new BudgetApiError("Budget isn't available for this account yet.",true,'disabled')
      if(error instanceof FunctionsFetchError)throw new BudgetApiError("Couldn't reach Budget. Check your connection, then refresh.",false,'unreachable')
    }
    throw new BudgetApiError(detail?.message??(name==='query-budget'?'Budget could not load. Please refresh.':'We couldn’t confirm the save result.'),definitive,detail?.code)
  }
  if(!data||typeof data!=='object')throw new BudgetApiError('The Budget response was incomplete. Please check again.',false)
  return data as T
}
function readWorkspace(periodId: string | null) {
  return invoke<Snapshot | PreparingWorkspace>('query-budget', {
    action: 'workspace',
    ...(periodId ? { period_id: periodId } : {}),
  })
}

export type Workspace = {
  snapshot:Snapshot|null; draft:Draft|null; editing:Setup|null; setEditing:(s:Setup|null)=>void;
  loading:boolean; busy:boolean; error:string; notice:string; pending:Command|null; canWrite:boolean;
  errorKind:'read'|'save'|undefined;
  refreshRateLimit?:{retryAfter?:number};
  readState:BudgetReadState;
  preparation:HistoryPreparation|null;
  impactPreparation:ImpactPreparation|null;
  refresh:()=>Promise<void>; run:(input:Record<string,unknown>)=>Promise<Receipt|null>; recover:()=>Promise<void>;
  sources:(after?:{booking_date:string;source_key:string})=>Promise<BudgetSourcesPage>;
  selectPeriod:(id:string|null)=>void;
  guardTaskNavigation:(guard:BudgetNavigationGuard)=>()=>void;
  previewAccountScope:(intent:AccountScopeIntent)=>Promise<AccountScopePreview>;
  previewRollover:(intent:RolloverIntent)=>Promise<RolloverPreview>;
  previewControl:(intent:ControlIntent)=>Promise<ControlPreview>;
  assistedSetup:(input:AssistanceRequest)=>Promise<AssistanceResult>;
  coverage:(accountId:string)=>Promise<BudgetCoverage>;
  accountActivity:()=>Promise<BudgetAccountActivity>;
  months:(options?:{refreshSource?:boolean})=>Promise<import('../lib/budgetMonths').BudgetMonths|null>;
}
export const BudgetContext=createContext<Workspace|null>(null)
export function useBudget(){const ctx=useContext(BudgetContext);if(!ctx)throw new Error('Budget workspace is unavailable');return ctx}

/** Lives above route unmounts. A tenant/user change creates an entirely new workspace. */
export function BudgetProvider({children}:{children:ReactNode}) {
  const {user,tenantId,role}=useAuth()
  const identity=user&&tenantId?`${user.id}:${tenantId}`:null
  // Install once, before BrowserRouter's history listener. Identity/session
  // remounts must not move the POP guard behind the router's listener.
  const guardResolver=useRef<()=>BudgetNavigationGuard|null>(()=>null)
  const requestNavigation=useBudgetNavigationGuard(()=>guardResolver.current())
  return <BudgetSession key={`${identity??'signed-out'}:${role??'none'}`} identity={identity} tenantId={tenantId} owner={role==='owner'} guardResolver={guardResolver} requestNavigation={requestNavigation}>{children}</BudgetSession>
}
function BudgetSession({children,identity,tenantId,owner,guardResolver,requestNavigation}:{children:ReactNode;identity:string|null;tenantId:string|null;owner:boolean;guardResolver:MutableRefObject<()=>BudgetNavigationGuard|null>;requestNavigation:(proceed:()=>void)=>void}) {
  const storageKey=identity?`halcyon-budget-pending-v1:${identity}`:null
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[draft,setDraft]=useState<Draft|null>(null)
  const [editing,setEditing]=useState<Setup|null>(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false)
  const [readState,setReadState]=useState<BudgetReadState>('idle')
  const [failure,setFailure]=useState<{kind:'read'|'save';message:string}|null>(null),[notice,setNotice]=useState('')
  const [refreshRateLimit,setRefreshRateLimit]=useState<Workspace['refreshRateLimit']>()
  const [preparation,setPreparation]=useState<HistoryPreparation|null>(null)
  const [impactPreparation,setImpactPreparation]=useState<ImpactPreparation|null>(null)
  const [selectedPeriod,setSelectedPeriod]=useState<string|null>(()=>new URLSearchParams(window.location.search).get('budgetPeriod'))
  useEffect(()=>{const pop=()=>setSelectedPeriod(new URLSearchParams(window.location.search).get('budgetPeriod'));window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop)},[])
  const [pending,setPending]=useState<Command|null>(()=>{
    try{return storageKey&&owner?JSON.parse(sessionStorage.getItem(storageKey)??'null'):null}catch{return null}
  })
  const mounted=useRef(true),working=useRef(false),sequence=useRef(0)
  const taskGuard=useRef<BudgetNavigationGuard|null>(null)
  const coverage=useCallback((accountId:string)=>invoke<BudgetCoverage>('query-budget',{action:'coverage',account_id:accountId}),[])
  // Readers that ask together for the same source revision share one request.
  const sourceRevision=useRef(snapshot?.source_revision);sourceRevision.current=snapshot?.source_revision
  const activityRead=useRef<{source:string|undefined;read:Promise<BudgetAccountActivity>}|null>(null)
  const accountActivity=useCallback(()=>{
    const source=sourceRevision.current,shared=activityRead.current
    if(shared&&shared.source===source)return shared.read
    const read=invoke<BudgetAccountActivity>('query-budget',{action:'account_activity'}).finally(()=>{if(activityRead.current?.read===read)activityRead.current=null})
    activityRead.current={source,read}
    return read
  },[])
  const guardTaskNavigation=useCallback((guard:BudgetNavigationGuard)=>{
    taskGuard.current=guard
    return ()=>{if(taskGuard.current===guard)taskGuard.current=null}
  },[])
  const sessionGuard=useRef<()=>BudgetNavigationGuard|null>(()=>null)
  sessionGuard.current=()=>taskGuard.current??(
    window.location.pathname==='/budget'&&pending?.action==='save_item'&&(pending as Command&{item?:{type?:string}}).item?.type==='goal'
      ? ()=>{} : null)
  useLayoutEffect(()=>{
    const resolve=()=>sessionGuard.current()
    guardResolver.current=resolve
    return ()=>{if(guardResolver.current===resolve)guardResolver.current=()=>null}
  },[guardResolver])
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;sequence.current++}},[])
  // Signing out/switching identity clears the old user's transient checkpoint, not their saved draft.
  useEffect(()=>()=>{if(storageKey)try{sessionStorage.removeItem(storageKey)}catch{}},[storageKey])
  useEffect(()=>{
    if(!editing&&!pending)return
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''}
    window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)
  },[editing,pending])
  const refresh=useCallback(async()=>{
    if(!identity)return
    const generation=++sequence.current;setLoading(true);setReadState('loading');setRefreshRateLimit(undefined)
    let checkingHistory=false
    const load=()=>Promise.all([
      readWorkspace(selectedPeriod),
      owner?invoke<Draft>('query-budget',{action:'draft'}):Promise.resolve(null),
    ])
    try {
      let first
      try{first=await load()}
      catch(e){
        // A refresh straight after a saved change (or Undo) can reach the read
        // limit. Wait for the window the server names and read once more, so the
        // owner sees the saved figures instead of a stale "may be out of date" view.
        if(!(e instanceof BudgetApiError&&e.code==='rate_limited'&&e.retryAfter&&e.retryAfter<=READ_RETRY_LIMIT_SECONDS))throw e
        if(!mounted.current||generation!==sequence.current)return
        setRefreshRateLimit({retryAfter:e.retryAfter})
        await new Promise(r=>setTimeout(r,e.retryAfter!*1000+250))
        if(!mounted.current||generation!==sequence.current)return
        first=await load()
      }
      const [loaded,nextDraft]=first
      let next=loaded
      for(let batch=0;isPreparing(next)&&batch<4;batch++){
        if(!mounted.current||generation!==sequence.current)return
        if(next.tenant_id!==tenantId)throw Error('Your workspace changed. Sign in again before continuing.')
        checkingHistory=true
        setPreparation(next.preparation)
        next=await invoke<PreparingWorkspace>('query-budget',historyRequest(next.preparation))
        if(isPreparing(next)&&next.preparation.ready)next=await readWorkspace(selectedPeriod)
      }
      if(!mounted.current||generation!==sequence.current)return
      if(next.tenant_id!==tenantId)throw new Error('Your workspace changed. Sign in again before continuing.')
      setDraft(nextDraft);setFailure(null);setRefreshRateLimit(undefined)
      if(isPreparing(next)){setPreparation(next.preparation);setReadState('preparing');return}
      setSnapshot(next as Snapshot);setPreparation(null);setReadState('ready')
    }catch(e){if(mounted.current&&generation===sequence.current){
      setRefreshRateLimit(e instanceof BudgetApiError&&e.code==='rate_limited'?{retryAfter:e.retryAfter}:undefined)
      setReadState('failed');setFailure({kind:'read',message:checkingHistory&&!(e instanceof BudgetApiError&&(e.definitive||e.code==='unreachable'))?'We couldn’t finish checking your history. Completed batches are saved. Continue loading when the connection is ready.':e instanceof Error?e.message:'Budget could not load.'})}}
    finally{if(mounted.current&&generation===sequence.current)setLoading(false)}
  },[identity,owner,tenantId,selectedPeriod])
  // Load only when the Budget page requests it, not on every authenticated route.
  function checkpoint(command:Command|null) {
    try{if(storageKey) {
      if(command)sessionStorage.setItem(storageKey,JSON.stringify(command))
      else sessionStorage.removeItem(storageKey)
    }}catch{if(command)throw new BudgetApiError('Enable tab storage before saving so an interrupted save can be recovered. No request was sent.',true)}
    setPending(command)
  }
  async function execute(command:Command,recovery:boolean):Promise<Receipt|null> {
    if(working.current||!owner)return null
    working.current=true;setBusy(true);setFailure(null);setNotice(recovery?'Checking the saved result…':'Saving your budget…')
    try {
      // Refuse to send if a reload-safe checkpoint cannot be stored.
      checkpoint(command)
      const receipt=recovery?await recoverBudgetCommand(command,b=>invoke('query-budget',b),b=>invoke('manage-budget',b)):await invoke<Receipt>('manage-budget',command)
      if(!mounted.current)return null
      if(receipt.request_id!==command.request_id||receipt.status!=='committed')throw new BudgetApiError('The saved result needs to be checked again.',false)
      const coverageChange=command.action==='confirm_coverage'||command.action==='revoke_coverage'
      checkpoint(null);if(!coverageChange)setEditing(null)
      setNotice(receipt.result.attention_version?'Review preference saved. Budget amounts are unchanged.':command.action==='save_draft'?'Draft saved. Your budget is not active yet.':command.action==='confirm_coverage'?'Account history dates confirmed. Transactions are unchanged.':command.action==='revoke_coverage'?'History confirmation removed. Transactions are unchanged.':'Budget saved. No money was moved.')
      await refresh();return receipt
    }catch(e){
      if(mounted.current) {
        if(e instanceof BudgetApiError&&['budget_stale_source','budget_stale_plan','budget_stale_method'].includes(e.code??''))setReadState('invalidated')
        if(e instanceof BudgetApiError&&e.definitive){checkpoint(null);setNotice('No new change was saved by this request.')}
        else setNotice('The result is not confirmed. Check the saved result before making another change.')
        setFailure({kind:'save',message:e instanceof Error?e.message:'Please try again.'})
      }
      return null
    }finally{working.current=false;if(mounted.current)setBusy(false)}
  }
  const run=async(input:Record<string,unknown>)=>{
    if(!BUDGET_ENABLED||pending||preparation||!snapshot||!snapshot.write_enabled||!owner||loading)return null
    return execute({ ...input,request_id:crypto.randomUUID(),expected_source:snapshot.source_revision,expected_method:BUDGET_METHOD } as Command,false)
  }
  async function sources(after?:{booking_date:string;source_key:string}) {
    if(!snapshot?.plan||!snapshot.period)throw new Error('Load a budget before matching activity.')
    const result=await invoke<BudgetSourcesPage>('query-budget',{action:'sources',plan_id:snapshot.plan.id,period_id:snapshot.period.id,...(after?{after_date:after.booking_date,after_key:after.source_key}:{})})
    if(!mounted.current)throw new Error('Your workspace changed. Reload before matching.')
    if(result.source_revision!==snapshot.source_revision||result.plan_version!==snapshot.plan.version)throw new Error('Activity changed. Refresh your budget and review the match again.')
    return result
  }
  async function review<T>(body:Record<string,unknown>):Promise<T>{
    const generation=sequence.current
    try{return await prepareImpact<T>(body,b=>invoke<T|ImpactPreparation>('query-budget',b),p=>{if(mounted.current)setImpactPreparation(p)},()=>mounted.current&&generation===sequence.current)}
    catch(e){if(e instanceof BudgetApiError&&!e.definitive)throw Error('We couldn’t finish checking the budget effects. Completed checks are saved. Review the effects again to continue; no budget change has been saved.');throw e}
  }
  return <BudgetContext.Provider value={{snapshot,draft,editing,setEditing,loading,busy,error:failure?.message??'',errorKind:failure?.kind,refreshRateLimit,notice,pending,readState,preparation,impactPreparation,canWrite:BUDGET_ENABLED&&owner&&!!snapshot?.write_enabled&&!pending&&!preparation&&!busy&&!loading,
    refresh,run,sources,coverage,accountActivity,
    months:async({refreshSource=false}={})=>{
      if(!snapshot?.plan||!snapshot.period||pending||preparation||loading)return null
      const planId=snapshot.plan.id,periodId=snapshot.period.id
      let source=snapshot.source_revision,version=snapshot.plan.version
      if(refreshSource){
        const generation=sequence.current
        // Read the workspace once without running refresh's history preparation or replacing its draft.
        const latest=await readWorkspace(periodId)
        if(!mounted.current||generation!==sequence.current)return null
        if(latest.tenant_id!==tenantId||isPreparing(latest)||latest.plan?.id!==planId||latest.period?.id!==periodId){
          throw new BudgetApiError('This budget window is not ready to read. Try again when your budget history is ready.',true,'budget_stale_source')
        }
        source=latest.source_revision
        version=latest.plan.version
      }
      return invoke<import('../lib/budgetMonths').BudgetMonths>('query-budget',{
        action:'months',plan_id:planId,period_id:periodId,expected_source:source,expected_plan:version,
      })
    },
    assistedSetup:async input=>{
      if(!owner||pending||working.current||loading)throw Error('Load the latest Budget workspace before checking history.')
      const result=await invoke<AssistanceResult>('query-budget',{action:'assisted_setup',...input})
      if(!mounted.current||result.source_revision!==snapshot?.source_revision)throw Error('Account activity changed while suggestions were being prepared. Check history again.')
      return result
    },previewControl:async intent=>{
      if(!owner||!snapshot?.plan||!snapshot.period||pending||working.current||loading)throw Error('Load the latest budget before reviewing a lifecycle change.')
      const result=await review<ControlPreview>({action:'preview_control',...intent,plan_id:snapshot.plan.id,period_id:snapshot.period.id,expected_plan:snapshot.plan.version,expected_source:snapshot.source_revision,expected_method:BUDGET_METHOD})
      if(!mounted.current||result.source_revision!==snapshot.source_revision||result.plan_version!==snapshot.plan.version)throw Error('Your budget changed. Review a fresh control preview.')
      return result
    },previewRollover:async intent=>{
      if(!owner||!snapshot?.plan||!snapshot.period||pending||working.current||loading)throw Error('Load the latest budget before reviewing rollover.')
      const result=await review<RolloverPreview>({action:'preview_rollover',...intent,plan_id:snapshot.plan.id,period_id:snapshot.period.id,expected_plan:snapshot.plan.version,expected_source:snapshot.source_revision,expected_method:BUDGET_METHOD})
      if(!mounted.current||result.source_revision!==snapshot.source_revision||result.plan_version!==snapshot.plan.version)throw Error('Your budget changed. Review a fresh rollover preview.')
      return result
    },previewAccountScope:async intent=>{
      if(!owner||!snapshot?.plan||!snapshot.period||pending||working.current||loading)throw Error('Load the latest budget before reviewing account changes.')
      const result=await review<AccountScopePreview>({action:'preview_account_scope',...intent,plan_id:snapshot.plan.id,period_id:snapshot.period.id,expected_plan:snapshot.plan.version,expected_source:snapshot.source_revision,expected_method:BUDGET_METHOD})
      if(!mounted.current||result.source_revision!==snapshot.source_revision||result.plan_version!==snapshot.plan.version)throw Error('Your budget changed. Review a fresh account preview.')
      return result
    },guardTaskNavigation,selectPeriod:id=>{if(editing||pending||working.current||loading)return;requestNavigation(()=>{const url=new URL(window.location.href);if(id)url.searchParams.set('budgetPeriod',id);else url.searchParams.delete('budgetPeriod');const state=window.history.state;window.history.pushState({...state,idx:(state?.idx??0)+1},'',url);if(id===selectedPeriod)void refresh();else setSelectedPeriod(id)})},recover:async()=>{if(pending)await execute(pending,true)}}}>{children}</BudgetContext.Provider>
}

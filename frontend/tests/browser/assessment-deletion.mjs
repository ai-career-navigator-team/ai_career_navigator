import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const debugOrigin = process.env.ASSESSMENT_CHROME_DEBUG_URL ?? 'http://127.0.0.1:9222'
const origin = process.env.ASSESSMENT_DEV_URL ?? 'http://127.0.0.1:5173'
const screenshots = process.env.ASSESSMENT_SCREENSHOT_DIR
const base = '/career-test/assessment'
const errors = []

function connect(url) {
  const ws=new WebSocket(url), pending=new Map()
  const ready=new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
  let id=0
  async function send(method,params={}) {
    await ready
    const key=++id
    return new Promise((resolve,reject)=>{
      pending.set(key,{resolve,reject})
      ws.send(JSON.stringify({id:key,method,params}))
    })
  }
  ws.onmessage=({data})=>{
    const msg=JSON.parse(data)
    const call=pending.get(msg.id)
    if(call){pending.delete(msg.id);if(msg.error) call.reject(Error(msg.error.message));else call.resolve(msg.result)}
    if(msg.method==='Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog',{accept:true})
    if(msg.method==='Runtime.exceptionThrown'||(msg.method==='Runtime.consoleAPICalled'&&msg.params.type==='error')||
        (msg.method==='Log.entryAdded'&&msg.params.entry.level==='error' &&
          !/^WebSocket connection to .+ failed: Page entered Back-Forward Cache\.$/.test(msg.params.entry.text))) errors.push(msg.params)
  }
  return {send,close:()=>ws.close()}
}
const json=async path=>(await fetch(debugOrigin+path,{headers:{Connection:'close'}})).json()
const browser=connect((await json('/json/version')).webSocketDebuggerUrl)
const {browserContextId}=await browser.send('Target.createBrowserContext')
let page
async function newTab(){
  const {targetId}=await browser.send('Target.createTarget',{url:'about:blank',browserContextId})
  const target=(await json('/json/list')).find(item=>item.id===targetId)
  page=connect(target.webSocketDebuggerUrl)
  for(const domain of ['Runtime','Page','Log','Accessibility']) await page.send(domain+'.enable')
  return {page,targetId}
}
const js=async expression=>{
  const response=await page.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true})
  if(response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description??expression)
  return response.result.value
}
async function until(expression){
  for(let n=0;n<150;n++){try{if(await js('Boolean('+expression+')'))return}catch{};await delay(30)}
  throw Error(expression+' at '+await js("location.href+' '+document.body?.innerText.slice(0,300)"))
}
const text=phrase=>`document.body.innerText.includes(${JSON.stringify(phrase)})`
async function go(path,phrase) {
  const result=await page.send('Page.navigate',{url:origin+path})
  assert.equal(result.errorText,undefined)
  if(phrase) await until('location.pathname==='+JSON.stringify(path.split('?')[0])+'&&'+text(phrase))
}

const trigger = "document.querySelector('.career-test-assessment-delete-trigger')"
const modal = "document.querySelector('.career-test-assessment-delete-dialog:modal')"
const tabOwn = "sessionStorage.getItem('ai-career.cv-workspace')"
const button = label => `[...${modal}.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})`
const click = label => js(button(label)+'.click()')
const choose = () => js("document.querySelector('fieldset label').click()")
const next = () => js("[...document.querySelectorAll('.career-test-session-navigation button')].find(b=>b.textContent.trim()==='Next').click()")
const open = async () => {
  await until(trigger+' && !'+trigger+'.disabled')
  await js(trigger+'.click()')
  await until(modal)
}
const bodyTitle = label => until(text(label))
const screenshot = async (name,width,height) => {
  await page.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
  if (!screenshots) return
  mkdirSync(screenshots, { recursive: true })
  const { data } = await page.send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(screenshots, name + '.png'), Buffer.from(data, 'base64'))
}
const repoSetup = `(async () => {
  window.importAppModule=path=>{
    const loaded=performance.getEntriesByType('resource').find(entry=>new URL(entry.name).pathname===path)
    return import(loaded?.name ?? path)
  }
  window.repo=(await importAppModule('/src/services/assessment/assessmentRepository.js')).assessmentRepository
  window.preview=await import('/src/services/assessment/assessmentPreviewAdapter.js')
  window.workspace=${tabOwn}
  window.make=(id,all=false)=> {
    const session=preview.createPreviewAssessment(id,new Date().toISOString())
    const questions=all?session.questions:session.questions.slice(0,1)
    return {session,answers:new Map(questions.map(q=>[q.id,q.type==='open_ended'?'Private test response':[q.options[0].id]])),questionIndex:0}
  }
  window.readAll=()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('ai-career-assessments')
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result,read=db.transaction('drafts').objectStore('drafts').getAll()
      read.onerror=()=>reject(read.error)
      read.onsuccess=()=>{resolve(read.result.filter(record=>record.workspaceId===workspace));db.close()}
    }
  })
})()`

const holdProfileResponse = method => js(`(async()=>{
  const {careerProfileService}=await importAppModule('/src/services/careerProfile/careerProfileService.js')
  const original=careerProfileService[${JSON.stringify(method)}]
  careerProfileService[${JSON.stringify(method)}]=async (...args)=>{
    careerProfileService[${JSON.stringify(method)}]=original
    const outcome=await original(...args)
    await new Promise(resolve=>{window.releaseProfileResponse=resolve})
    window.heldProfileRequestAborted=args.find(arg=>arg instanceof AbortSignal).aborted
    return outcome
  }
})()`)
const releaseProfileResponse = async () => {
  await js('window.releaseProfileResponse()')
  await until('typeof window.heldProfileRequestAborted==="boolean"')
  assert.equal(await js('heldProfileRequestAborted'),true)
}
const followLink = label => js(`Array.from(document.querySelectorAll('a')).find(link=>link.textContent.trim()===${JSON.stringify(label)}).click()`)

try {
  await newTab()
  const intro=page
  await go(base,'Start Assessment')
  await js("document.querySelector('.career-test-introduction-start').click()")
  await until("document.querySelector('fieldset')")
  await js(repoSetup)
  await choose()
  await next()
  await bodyTitle('Question 2 of 20')
  await open()
  assert.equal(await js("document.activeElement.textContent"),'Cancel')
  assert.equal(await js(`${modal}.querySelector('h2').textContent`),'Delete Assessment?')
  await screenshot('session-delete-mobile',390,844)
  for(const [width,height] of [[320,240],[375,568],[390,844],[768,1024],[1440,900],[1920,1080]]){
    await page.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
    assert.ok(await js(`(() => {const d=${modal},r=d.getBoundingClientRect(); return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&d.scrollWidth<=d.clientWidth&&document.documentElement.scrollWidth===innerWidth})()`))
  }
  await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
  await until('!'+modal+' && document.activeElement==='+trigger)
  await bodyTitle('Question 2 of 20')
  assert.ok(await js(text('5%')))
  await open()
  assert.equal(await js("getComputedStyle(document.documentElement).overflow"), 'hidden')
  assert.ok(await js(`${modal}.innerText.includes('This action cannot be undone.') && ${modal}.innerText.includes('Your previous completed assessments and results will not be affected.')`))
  await js(`${modal}.querySelector('[aria-label="Close delete confirmation"]').click()`)
  await until('!'+modal+' && document.activeElement==='+trigger)
  await bodyTitle('Question 2 of 20')
  await open()
  await click('Cancel')
  await until('!'+modal)
  assert.equal((await js('readAll()')).length,0)
  await open()
  await click('Delete Assessment')
  await until("location.pathname==="+JSON.stringify(base)+' && '+text('Start Assessment'))
  const [unsaved]=await js('readAll()')
  assert.deepEqual(Object.keys(unsaved).sort(),['session','status','workspaceId'])
  assert.equal(unsaved.status,'deleted')
  for (const name of ['save','complete']) {
    assert.equal(await js(`repo.${name}(workspace,make(${JSON.stringify(unsaved.session.id)},true)).then(()=>false,e=>e.message.includes('deleted'))`),true)
  }
  console.log('PASS unsaved deletion, Cancel and Escape preserve position and progress, narrow dialog fit and stale writes blocked')


  const guidanceStorage = await js(`(async()=>{
    const id = 'guidance-storage-'+crypto.randomUUID()
    const source = await repo.complete(workspace,make(id,true))
    const {createGuidanceProgressStore} = await import(
      '/src/services/careerGuidance/careerGuidanceProgress.js'
    )

    const identity = {
      workspaceId:workspace,
      sourceAssessmentId:id,
      guidanceId:'storage-test-plan',
      createdAt:'2026-09-30T12:00:00Z',
      section:'goals',
      entries:[{id:'goal-1',title:'Learn AI'}]
    }

    const store = createGuidanceProgressStore(identity)
    const empty = {
      personalEntries:[],
      completed:[],
      priorities:[]
    }

    const progress = {
      ...empty,
      personalEntries:[{id:'personal-1',title:'Build portfolio'}],
      completed:['recommended:goal-1']
    }

    const initial = await store.load()
    const revision = await store.save(progress,null)
    const reopened = await createGuidanceProgressStore(identity).load()

    const race = await Promise.allSettled([
      store.save(progress,revision),
      store.save(empty,revision)
    ])

    const current = await store.load()
    const winner = race.find(result=>result.status==='fulfilled')

    const otherSection = await createGuidanceProgressStore({
      ...identity,section:'actionPlan'
    }).load()

    const otherPlan = await createGuidanceProgressStore({
      ...identity,guidanceId:'other-plan'
    }).load()

    const unauthorized = await createGuidanceProgressStore({
      ...identity,workspaceId:'unauthorized-'+crypto.randomUUID()
    }).load().then(()=>false,()=>true)

    const controller = new AbortController()
    controller.abort()

    const cancelled = await store.save(
      empty,current.revision,controller.signal
    ).then(()=>false,()=>true)

    const snapshot = await repo.getCompleted(workspace,id)

    const expected = {
      sessionId:id,
      completedAt:source.completedAt,
      revision:source.revision,
      schemaVersion:source.session.schemaVersion,
      frameworkVersion:source.session.frameworkVersion,
      questionSetVersion:source.session.questionSetVersion
    }

    await repo.deleteCompleted(workspace,id,expected)

    const readRejected = await store.load().then(
      ()=>false,()=>true
    )

    const writeRejected = await store.save(
      empty,current.revision
    ).then(()=>false,()=>true)

    return {
      initialEmpty:initial.revision===null,
      persisted:JSON.stringify(reopened.progress)===JSON.stringify(progress),
      revisionRestored:reopened.revision===revision,
      raceWinnerCount:race.filter(r=>r.status==='fulfilled').length,
      latestRevision:current.revision===winner?.value,
      sectionIsolated:otherSection.revision===null,
      planIsolated:otherPlan.revision===null,
      unauthorized,
      cancelled,
      completionUnchanged:source.revision===snapshot.revision &&
        JSON.stringify(source.answers)===JSON.stringify(snapshot.answers),
      deleted:await repo.wasCompletedDeleted(workspace,id),
      readRejected,
      writeRejected
    }
  })()`)

  assert.equal(guidanceStorage.raceWinnerCount,1)

  for(const [name,value] of Object.entries(guidanceStorage)){
    if(name!=='raceWinnerCount') assert.equal(value,true,name)
  }

  console.log('PASS Guidance real IndexedDB persistence, revision conflicts, isolation, cancellation and completed deletion')
  const archiveResult = await js(`(async()=>{
    const {archiveEntry}=await import('/src/services/careerGuidance/careerGuidanceArchive.js')
    const id='guidance-archive-final-test'
    const completed=await repo.complete(workspace,make(id,true))
    const guidance={status:'ready',sourceAssessmentId:id,guidanceId:'archive-final',createdAt:'2026-09-30T12:00:00Z',cards:{goals:{availability:'available',entries:[{id:'goal',title:'Learn'}]}}}
    const initial=archiveEntry(guidance,null,'Initial',true)
    const read=async()=> (await repo.readGuidanceArchive(workspace)).find(x=>x.sourceAssessmentId===id)
    await repo.writeGuidanceArchive(workspace,id,initial,null)
    const loaded=await read()
    const candidates=['First','Second'].map(name=>archiveEntry(guidance,loaded,name,true))
    const outcomes=await Promise.allSettled(candidates.map(item=>repo.writeGuidanceArchive(workspace,id,item,loaded.revision)))
    const winner=await read()
    const removed=archiveEntry(guidance,winner,winner.title,false)
    await repo.writeGuidanceArchive(workspace,id,removed,winner.revision)
    const history=await read()
    const rejects=async fn=>{try{await fn();return false}catch{return true}}
    const wrongSource=await rejects(()=>repo.writeGuidanceArchive(workspace,id,{...removed,sourceAssessmentId:'other'},removed.revision))
    const wrongWorkspace=await rejects(()=>repo.readGuidanceArchive('unauthorized-archive-workspace'))
    const controller=new AbortController();controller.abort()
    const cancelled=await rejects(()=>repo.readGuidanceArchive(workspace,controller.signal))
    const unchanged=await repo.getCompleted(workspace,id)
    await repo.deleteCompleted(workspace,id,{...completed.session,sessionId:id,completedAt:completed.completedAt,revision:completed.revision})
    return {loaded:loaded.revision===initial.revision,race:outcomes.filter(x=>x.status==='fulfilled').length,history:history.saved===false&&history.firstViewedAt===initial.firstViewedAt,wrongSource,wrongWorkspace,cancelled,immutable:unchanged.revision===completed.revision&&JSON.stringify(unchanged.answers)===JSON.stringify(completed.answers),deleted:!(await read()),blocked:await rejects(()=>repo.writeGuidanceArchive(workspace,id,removed,null))}
  })()`)
  assert.deepEqual(archiveResult,{loaded:true,race:1,history:true,wrongSource:true,wrongWorkspace:true,cancelled:true,immutable:true,deleted:true,blocked:true})
  console.log('PASS Guidance archive real IndexedDB, concurrent revision writes, isolation, cancellation and deletion')


  const seeded=await js(`(async()=>{
    const completed=await repo.complete(workspace,make('delete-check-completed',true))
    const older=await repo.save(workspace,make('delete-check-unrelated'))
    await new Promise(r=>setTimeout(r,12))
    const victim=await repo.save(workspace,make('delete-check-victim'))
    return {completed,older,victim,workspace}
  })()`)
  await go(base,'Assessment in Progress')
  await js(repoSetup)
  assert.ok(await js("document.querySelector('.career-test-assessment-resume a').href.endsWith('delete-check-victim')"))
  await open()
  await screenshot('draft-delete-desktop',1440,900)
  await js(`(() => {
    window.originalPut=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(record,...other){
      if(record.status==='deleted') throw new Error('Injected delete write failure')
      return originalPut.call(this,record,...other)
    }
  })()`)
  await click('Delete Assessment')
  await bodyTitle('Unable to delete this assessment.')
  assert.deepEqual(await js("repo.get(workspace,'delete-check-victim')"),seeded.victim)
  await js('void (IDBObjectStore.prototype.put=originalPut)')
  const updated=await js(`repo.save(workspace,{...make('delete-check-victim'),questionIndex:1})`)
  await click('Delete Assessment')
  await bodyTitle('Saved progress has changed.')
  assert.deepEqual(await js("repo.get(workspace,'delete-check-victim')"),updated)
  await click('Check Again')
  await bodyTitle('Saved progress was checked.')
  console.log('PASS transaction failure and concurrent revision preserve the draft and permit explicit re-confirmation')

  await newTab()
  const sessionTab=page
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(seeded.workspace)})`
  })
  await go(base+'/session?resume=delete-check-victim','Question 2 of 20')
  await open()
  page=intro
  await js(`(() => {const target=${button('Delete Assessment')}; target.click();target.click();target.click()})()`)
  await until("!document.querySelector('dialog:modal') && document.querySelector('.career-test-assessment-resume a')?.href.endsWith('delete-check-unrelated')")
  page=sessionTab
  await until("location.pathname==="+JSON.stringify(base)+" && !document.querySelector('dialog:modal')")
  await go(base+'/session?resume=delete-check-victim','The saved assessment could not be found.')
  page=intro
  assert.equal(await js("repo.get(workspace,'delete-check-victim')"),undefined)
  assert.deepEqual(await js("repo.getCompleted(workspace,'delete-check-completed')"),seeded.completed)
  assert.deepEqual(await js("repo.get(workspace,'delete-check-unrelated')"),seeded.older)
  assert.equal(await js("repo.getSessionStatus(workspace,'delete-check-victim')"),'deleted')
  assert.equal(await js("repo.deleteInProgress(workspace,'delete-check-completed',null).then(()=>false,e=>/changed/.test(e.message))"),true)
  console.log('PASS saved card deletion synchronizes another tab, rejects stale URLs, preserves completed and unrelated records')
  const races=await js(`(async()=>{
    const outcomes=[]
    for(const id of ['delete-race-a','delete-race-b']){
      const snapshot=make(id,true)
      const draft=await repo.save(workspace,snapshot)
      const requests=id.endsWith('a')
        ? [repo.complete(workspace,snapshot),repo.deleteInProgress(workspace,id,draft)]
        : [repo.deleteInProgress(workspace,id,draft),repo.complete(workspace,snapshot)]
      const results=await Promise.allSettled(requests)
      outcomes.push({committed:results.filter(r=>r.status==='fulfilled').length,status:await repo.getSessionStatus(workspace,id)})
    }
    return outcomes
  })()`)
  assert.ok(races.every(({committed,status})=>committed===1&&['completed','deleted'].includes(status)))
  console.log('PASS simultaneous completion and deletion have exactly one winner')

  await js("repo.save(workspace,make('delete-check-storage-event'))")
  await go(base,'Assessment in Progress')
  await js(repoSetup)
  await until("document.querySelector('.career-test-assessment-resume a').href.endsWith('delete-check-storage-event')")
  page=sessionTab
  await go(base+'/session?resume=delete-check-storage-event','Question 1 of 20')
  page=intro
  await open()
  await js('void (window.BroadcastChannel=undefined)')
  await click('Delete Assessment')
  page=sessionTab
  await until("location.pathname==="+JSON.stringify(base)+" && !document.querySelector('dialog:modal')")
  page=intro
  assert.equal(await js("repo.getSessionStatus(workspace,'delete-check-storage-event')"),'deleted')
  console.log('PASS storage-event fallback synchronizes another tab after confirmed deletion')
  await js("repo.save(workspace,make('delete-resumed-direct'))")
  await go(base+'/session?resume=delete-resumed-direct','Question 1 of 20')
  await js(repoSetup)
  await open()
  await click('Delete Assessment')
  await until("location.pathname==="+JSON.stringify(base)+" && !document.querySelector('dialog:modal')")
  await js('history.back()')
  await until("location.pathname==="+JSON.stringify(base)+" && !location.search.includes('delete-resumed-direct')")
  await js(repoSetup)
  assert.equal(await js("repo.getSessionStatus(workspace,'delete-resumed-direct')"), 'deleted')
  console.log('PASS resumed session header deletion and browser Back cannot restore its progress')

  await js("repo.save(workspace,make('delete-uncertain-test'))")
  await go(base+'/session?resume=delete-uncertain-test','Question 1 of 20')
  await js(repoSetup)
  await js(`(() => {
    const commit=repo.deleteInProgress
    const read=repo.getSessionStatus
    repo.deleteInProgress=async (...args)=>{
      await commit(...args)
      repo.getSessionStatus=async (...readArgs)=>{
        if (!window.allowDeletionStatusRead) throw Error('Injected status read failure')
        return read(...readArgs)
      }
      throw Error('Injected loss of deletion acknowledgment')
    }
  })()`)
  await open()
  await click('Delete Assessment')
  await bodyTitle('Unable to confirm whether this assessment was deleted.')
  await js('void (window.allowDeletionStatusRead=true)')
  await click('Check Status')
  await until("location.pathname==="+JSON.stringify(base)+" && !document.querySelector('dialog:modal')")
  assert.equal(await js("repo.getSessionStatus(workspace,'delete-uncertain-test')"), 'deleted')
  console.log('PASS uncertain outcome reconciles the committed marker before reporting success')

  const revoked = await js("repo.save(workspace,make('delete-revocation-test'))")
  await go(base+'/session?resume=delete-revocation-test','Question 1 of 20')
  await js(repoSetup)
  await js(`(() => {
    const commit=repo.deleteInProgress
    repo.deleteInProgress=async (...args)=>{
      await new Promise(resolve=>{window.releaseDelete=resolve})
      try { return await commit(...args) }
      finally { repo.deleteInProgress=commit }
    }
  })()`)
  await open()
  await click('Delete Assessment')
  await until("typeof releaseDelete==='function'")
  await js(`(() => {
    const key='ai-career.cv-workspace-ended.'+sessionStorage.getItem('ai-career.cv-workspace')
    localStorage.setItem(key,'1')
    dispatchEvent(new StorageEvent('storage',{key,newValue:'1'}))
  })()`)
  await until("!document.querySelector('dialog:modal') && !document.querySelector('fieldset')")
  await js('releaseDelete()')
  const remaining=await js('readAll()')
  assert.deepEqual(remaining.find(x=>x.session.id==='delete-revocation-test'), revoked)
  assert.equal(await js("repo.deleteInProgress(workspace,'delete-revocation-test',null).then(()=>false,()=>true)"), true)
  console.log('PASS workspace revocation and unauthorized deletion preserve the draft')
  await newTab()
  const manager = page
  const historyPath = '/career-test/profile?view=assessments'
  await go(historyPath,'No Assessments Yet')
  await js(repoSetup)
  const completedData = await js(`(async()=>{
    const draft=await repo.save(workspace,make('keep-this-draft'))
    const stable=await repo.complete(workspace,make('older-completed',true))
    const source=await repo.complete(workspace,make('latest/%2F + completed',true))
    return {workspace, draft, stable, source}
  })()`)
  const originalPath=base+'/results/'+encodeURIComponent(completedData.source.session.id)
  const sourceId=JSON.stringify(completedData.source.session.id)
  await go(historyPath,'Previous Assessments')
  await js(repoSetup)
  const sourceRow=`Array.from(document.querySelectorAll('.career-profile-assessment-row')).find(row=>row.querySelector('a').pathname===${JSON.stringify(originalPath)})`
  await until(sourceRow)
  await js(`(${sourceRow}).querySelector('.career-test-assessment-delete-trigger').click()`)
  await bodyTitle('Delete Assessment?')
  await js(`(()=>{
    const put=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(value,...keys){
      if(value.status==='deleted' && value.completed){
        IDBObjectStore.prototype.put=put
        throw Error('Injected completed marker write failure')
      }
      return put.call(this,value,...keys)
    }
  })()`)
  await click('Delete Assessment')
  await bodyTitle('Unable to delete this assessment.')
  assert.deepEqual(await js(`repo.getCompleted(workspace,${sourceId})`),completedData.source)
  await click('Cancel')
  await until('!'+modal)
  await js(`(${sourceRow}).querySelector('.career-test-assessment-delete-trigger').click()`)
  await js(`(async()=>{
    await new Promise((resolve,reject)=>{
      const open=indexedDB.open('ai-career-assessments')
      open.onerror=()=>reject(open.error)
      open.onsuccess=()=>{
        const db=open.result, tx=db.transaction('drafts','readwrite'), store=tx.objectStore('drafts')
        const req=store.get([workspace,${sourceId}])
        req.onsuccess=()=>store.put({...req.result,revision:'changed-completion-revision'})
        tx.oncomplete=()=>{db.close();resolve()}
        tx.onabort=()=>{db.close();reject(tx.error)}
      }
    })
  })()`)
  await click('Delete Assessment')
  await bodyTitle('This assessment has changed.')
  await click('Check Again')
  await until('!'+modal)
  assert.equal(await js(`repo.getSessionStatus(workspace,${sourceId})`),'completed')

  await newTab()
  const resultsTab=page
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(completedData.workspace)})`
  })
  await go(historyPath,'Previous Assessments')
  await js(repoSetup)
  const installResults = delayed => js(`(async()=>{
    const { assessmentResultsService, createAssessmentResultsService }=await importAppModule('/src/services/assessment/assessmentResultsService.js')
    const metadata={sessionId:${sourceId},schemaVersion:'1',frameworkVersion:'preview-1',questionSetVersion:'preview-1',
      status:'ready',resultId:'browser-test-results',methodologyVersion:'browser-test',
      createdAt:'2026-01-01T12:00:00Z',completedAt:'2026-01-01T12:00:00Z'}
    assessmentResultsService.retrieve=createAssessmentResultsService({
      getStatus:async()=>metadata,
      getResults:async(_id,_versions,signal)=>{
        if (${delayed}) await new Promise(resolve=>{
          window.releaseDeletedResults=()=>{window.deletedResultsAborted=signal.aborted;resolve()}
        })
        return {...metadata,sections:{careerRecommendations:[{careerId:'test-role',title:'Test recommendation'}]}}
      }
    },{isDeleted:repo.wasCompletedDeleted}).retrieve
  })()`)
  await installResults(false)
  await js(`(${sourceRow}).querySelector('a').click()`)
  await until("location.pathname==="+JSON.stringify(originalPath)+" && "+text('Your Assessment Results'))
  await js("document.querySelector('.career-test-results-career-trigger').click()")
  await until("document.querySelector('.career-test-recommendation-dialog:modal')")
  await newTab()
  const retakeTab=page
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(completedData.workspace)})`
  })
  await go(originalPath,'Analysis Unavailable')
  await js(repoSetup)
  await js("document.querySelector('.career-test-results-retake').click()")
  await until("document.querySelector('dialog:modal') && "+text('You have an unfinished assessment.'))
  await js(`(()=>{
    const start=repo.startRetake
    repo.startRetake=async (...args)=>{
      window.blockedRetakeId=args[2].id
      await new Promise(resolve=>{window.releaseInvalidRetake=resolve})
      window.retakeWasAborted=args[4].aborted
      return start(...args)
    }
    Array.from(document.querySelectorAll('dialog:modal button')).find(button=>button.textContent==='Start New Assessment').click()
  })()`)
  await until("Array.from(document.querySelectorAll('dialog:modal button')).some(button=>button.textContent==='Replace and Start New' && !button.disabled)")
  await js("Array.from(document.querySelectorAll('dialog:modal button')).find(button=>button.textContent==='Replace and Start New').click()")
  await until('window.releaseInvalidRetake')
  await newTab()
  const profileTab=page
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(completedData.workspace)})`
  })
  await go('/career-test/profile?assessment='+encodeURIComponent(completedData.source.session.id),'Selected assessment:')

  await newTab()
  const compareTab=page
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(completedData.workspace)})`
  })
  await go('/career-test/profile?view=compare','Compare Assessments')
  await js(repoSetup)
  const compareForm="document.querySelector('.career-profile-compare-form')"
  const choosePair=`Array.from(${compareForm}.querySelectorAll('select')).forEach((select,index)=>{
    select.value=[${sourceId},'older-completed'][index]
    select.dispatchEvent(new Event('change',{bubbles:true}))
  })`
  await js(`(async()=>{
    const {careerProfileService}=await importAppModule('/src/services/careerProfile/careerProfileService.js')
    const compare=careerProfileService.compare
    careerProfileService.compare=(owner,left,right,signal)=>new Promise(resolve=>{
      window.releaseStaleComparison=async ()=>{
        window.staleComparisonAborted=signal.aborted
        resolve(await compare(owner,left,right))
      }
      careerProfileService.compare=compare
    })
  })()`)
  await js(choosePair)
  await js(compareForm+".querySelector('button[type=submit]').click()")
  await bodyTitle('Comparing assessments…')
  await js(compareForm+".querySelector('button[type=button]').click()")
  await js('releaseStaleComparison()')
  assert.equal(await js('staleComparisonAborted'),true)
  assert.equal(await js(text('Comparison Results')),false)
  await js(choosePair)
  await js(compareForm+".querySelector('button[type=submit]').click()")
  await bodyTitle('Comparison Results')

  await newTab()
  const evolutionTab=page
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(completedData.workspace)})`
  })
  await go('/career-test/profile?view=evolution','2 completed assessments')
  assert.equal(await js(`Array.from(document.querySelectorAll('.career-profile-evolution-timeline a'))
    .some(link=>link.pathname===${JSON.stringify(originalPath)})`),true)

  await newTab()
  const foreignTab=page
  await go(originalPath,'Assessment Not Found')
  assert.equal(await js(text('Download Results')),false)
  foreignTab.close()

  await newTab()
  const delayedTab=page
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(completedData.workspace)})`
  })
  await go('/career-test/profile?view=compare','Compare Assessments')
  await js(repoSetup)
  await js(choosePair)
  await js(compareForm+".querySelector('button[type=submit]').click()")
  await bodyTitle('Comparison Results')
  await installResults(true)
  await js("Array.from(document.querySelectorAll('a')).find(link=>link.textContent==='View Results for Assessment A').click()")
  await until('window.releaseDeletedResults')

  page=compareTab
  await holdProfileResponse('compare')
  await js(compareForm+".querySelector('button[type=submit]').click()")
  await bodyTitle('Comparing assessments…')
  await until('window.releaseProfileResponse')
  page=evolutionTab
  await followLink('History & Evolution')
  await bodyTitle('View Profile Evolution')
  await js(repoSetup)
  await holdProfileResponse('evolution')
  await followLink('View Profile Evolution')
  await until('window.releaseProfileResponse')
  await bodyTitle('Loading profile evolution…')

  await newTab()
  const retryTab=page
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(completedData.workspace)})`
  })
  await go('/career-test/profile?assessment='+encodeURIComponent(completedData.source.session.id),'Your assessment analysis is unavailable.')
  await js(repoSetup)
  await holdProfileResponse('current')
  await js("document.querySelector('.career-profile-recovery button').click()")
  await until('window.releaseProfileResponse')
  assert.equal(await js(text('View Results')),false)

  page=manager
  await js(`(${sourceRow}).querySelector('.career-test-assessment-delete-trigger').click()`)
  await until(modal)
  await js(`(()=>{
    const commit=repo.deleteCompleted
    window.completedDeletes=0
    repo.deleteCompleted=async (...args)=>{
      completedDeletes++
      await new Promise(resolve=>{window.releaseCompletedDelete=resolve})
      return commit(...args)
    }
    const target=${button('Delete Assessment')}
    target.click();target.click();target.click()
  })()`)
  await until(text('Deleting...'))
  assert.equal(await js('completedDeletes'),1)
  await js('releaseCompletedDelete()')
  await until("!document.querySelector('dialog:modal') && document.querySelectorAll('.career-profile-assessment-row').length===1")
  assert.equal(await js(`repo.wasCompletedDeleted(workspace,${sourceId})`),true)
  assert.deepEqual(await js(`readAll().then(records=>records.find(record=>record.session.id===${sourceId}))`),{
    workspaceId:completedData.workspace,session:{id:completedData.source.session.id},status:'deleted',completed:true
  })
  for (const method of ['save','complete']) {
    assert.equal(await js(`repo.${method}(workspace,make(${sourceId},true)).then(()=>false,()=>true)`),true)
  }
  assert.equal(await js(`(async()=>repo.startRetake(workspace,${sourceId},make('must-not-start').session,await repo.getLatest(workspace)).then(()=>false,()=>true))()`),true)
  assert.deepEqual(await js("repo.get(workspace,'keep-this-draft')"),completedData.draft)
  assert.deepEqual(await js("repo.getCompleted(workspace,'older-completed')"),completedData.stable)
  page=resultsTab
  await bodyTitle('Assessment Not Found')
  assert.equal(await js("!!document.querySelector('dialog:modal') || document.body.innerText.includes('Download Results')"),false)
  await js('history.back()')
  await bodyTitle('Previous Assessments')
  await js('history.forward()')
  await bodyTitle('Assessment Not Found')
  page=retakeTab
  await bodyTitle('Assessment Not Found')
  assert.equal(await js("document.querySelector('dialog:modal')"),null)
  await js('releaseInvalidRetake()')
  await until('window.retakeWasAborted')
  assert.equal(await js("repo.get(workspace,blockedRetakeId).then(Boolean)"),false)
  await go(originalPath,'Assessment Not Found')
  page=compareTab
  await bodyTitle('A selected assessment is no longer available.')
  await releaseProfileResponse()
  assert.equal(await js(text('Comparison Results')),false)
  assert.equal(await js("document.querySelector('.career-profile-compare-form')"),null)
  page=evolutionTab
  await bodyTitle('1 completed assessment')
  await releaseProfileResponse()
  assert.equal(await js(`Array.from(document.querySelectorAll('.career-profile-evolution-timeline a'))
    .some(link=>link.pathname===${JSON.stringify(originalPath)})`),false)
  page=delayedTab
  await bodyTitle('Assessment Not Found')
  await js('releaseDeletedResults()')
  assert.equal(await js('deletedResultsAborted'),true)
  assert.equal(await js(text('Test recommendation')),false)
  await js("Array.from(document.querySelectorAll('a')).find(link=>link.textContent.trim()==='Back to Compare Results').click()")
  await bodyTitle('A selected assessment is no longer available.')
  assert.equal(await js(text('Comparison Results')),false)
  assert.equal(await js("Array.from(document.querySelectorAll('a')).find(link=>link.textContent==='View Results for Assessment B').pathname"),base+'/results/older-completed')
  page=retryTab
  await bodyTitle('Assessment Not Found')
  await releaseProfileResponse()
  assert.equal(await js("document.querySelector('.career-profile-information time')"),null)
  assert.equal(await js(text('View Results')),false)
  assert.equal(await js(text('Retake Assessment')),false)
  retryTab.close()
  evolutionTab.close()
  compareTab.close()
  delayedTab.close()
  page=profileTab
  await until("!location.search.includes('assessment=') && "+text('Last assessment:'))
  await js(repoSetup)
  await go(historyPath,'Previous Assessments')
  await js(repoSetup)
  await js(`(async()=>{
    const { careerProfileService }=await importAppModule('/src/services/careerProfile/careerProfileService.js')
    const history=careerProfileService.history
    careerProfileService.history=async (...args)=>{
      careerProfileService.history=history
      const result=await history(...args)
      await new Promise(resolve=>{window.releaseObsoleteListing=resolve})
      window.obsoleteListingAborted=args[1].aborted
      return result
    }
    window.dispatchEvent(new Event('focus'))
  })()`)
  await until('window.releaseObsoleteListing')
  await open()
  await click('Delete Assessment')
  await bodyTitle('No Assessments Yet')
  await js('releaseObsoleteListing()')
  await until('window.obsoleteListingAborted')
  assert.equal(await js("document.querySelectorAll('.career-profile-assessment-row').length"),0)
  console.log('PASS completed deletion revision conflicts, duplicate UI submissions, cross-tab Results, dialogs, comparison and evolution, cancellation of cleared comparison, historical fallback, stale writes and retake protection, direct and history URL invalidation, final deletion, and draft preservation')
  resultsTab.close()
  retakeTab.close()
  manager.close()
  sessionTab.close()

  await newTab()
  const retakeFlow = page
  const profilePath = '/career-test/profile'
  const retakeDialog = "document.querySelector('.career-test-save-exit-dialog:modal')"
  const retakeButton = label => `[...${retakeDialog}.querySelectorAll('button')].find(button=>button.textContent.trim()===${JSON.stringify(label)})`
  const retakeClick = label => js(retakeButton(label)+'.click()')
  const openRetake = async (selector = "document.querySelector('.career-test-results-retake')") => {
    await until(selector+' && !'+selector+'.disabled')
    await js(selector+'.click()')
    await until(retakeDialog+` && ${retakeButton('Start New Assessment')}`)
  }
  const dialogText = label => until(retakeDialog+`.innerText.includes(${JSON.stringify(label)})`)
  await go(profilePath,'No Assessments Yet')
  assert.equal(await js(text('Retake Assessment')),false)
  await js(repoSetup)
  const retakeData = await js(`(async()=>{
    const earlier=await repo.complete(workspace,make('z-early-retake-source',true))
    const latest=await repo.complete(workspace,make('a-latest-retake-source',true))
    return {workspace,earlier,latest}
  })()`)
  const earlierId = JSON.stringify(retakeData.earlier.session.id)
  const latestId = JSON.stringify(retakeData.latest.session.id)
  const earlierProfile = profilePath+'?assessment='+encodeURIComponent(retakeData.earlier.session.id)
  const latestResults = base+'/results/'+encodeURIComponent(retakeData.latest.session.id)
  async function captureSourceRead() {
    await js(repoSetup)
    await js(`(()=>{
      const get=repo.getCompleted
      repo.getCompleted=async (...args)=>{
        window.retakeSourceRead=args[1]
        return get(...args)
      }
    })()`)
  }
  for (const [path,label,id] of [
    [profilePath,'Last assessment:',retakeData.latest.session.id],
    [earlierProfile,'Selected assessment:',retakeData.earlier.session.id],
    [latestResults,'Analysis Unavailable',retakeData.latest.session.id]
  ]) {
    await go(path,label)
    await captureSourceRead()
    await openRetake()
    await dialogText('Retake Assessment?')
    assert.equal(await js('retakeSourceRead'),id)
    assert.equal(await js("document.activeElement.textContent"),'Cancel')
    assert.equal(await js(`${retakeDialog}.innerText.includes('Your previous assessment results will be preserved.')`),true)
    await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
    await until('!'+retakeDialog+" && document.activeElement.classList.contains('career-test-results-retake')")
    assert.equal(await js('repo.getLatest(workspace).then(Boolean)'),false)
  }

  const saved = await js(`(async()=>{
    const snapshot=make('saved/%2F + draft')
    const question=snapshot.session.questions[1]
    snapshot.answers.set(question.id,[question.options[1].id])
    snapshot.questionIndex=2
    return repo.save(workspace,snapshot)
  })()`)
  const savedId = JSON.stringify(saved.session.id)
  const savedPath = base+'/session?resume='+encodeURIComponent(saved.session.id)
  await go(historyPath,'Previous Assessments')
  await captureSourceRead()
  const historicalRetake = `Array.from(document.querySelectorAll('.career-profile-assessment-row'))
    .find(row=>row.querySelector('a').pathname.endsWith('z-early-retake-source')).querySelector('.career-test-results-retake')`
  await openRetake(historicalRetake)
  await dialogText('Assessment in Progress')
  await js(`(async()=>{
    const { careerProfileService }=await importAppModule('/src/services/careerProfile/careerProfileService.js')
    const history=careerProfileService.history
    window.originalRetakeDialog=${retakeDialog}
    window.originalRetakeFocus=document.activeElement
    window.historyRechecked=false
    careerProfileService.history=async (...args)=>{
      const result=await history(...args)
      window.historyRechecked=true
      return result
    }
    window.dispatchEvent(new Event('focus'))
  })()`)
  await until('window.historyRechecked')
  await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
  assert.equal(await js(`${retakeDialog}===originalRetakeDialog && document.activeElement===originalRetakeFocus`),true)
  await js("historyRechecked=false;window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:false}))")
  await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
  assert.equal(await js('historyRechecked'),false)
  await js("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
  await until('window.historyRechecked')
  assert.equal(await js(`${retakeDialog}===originalRetakeDialog && document.activeElement===originalRetakeFocus`),true)
  assert.equal(await js('retakeSourceRead'),retakeData.earlier.session.id)
  assert.equal(await js(`${retakeDialog}.querySelector('[role=progressbar]').getAttribute('aria-valuetext')`),'2 of 20 questions answered (10%)')
  assert.equal(await js(`${retakeDialog}.querySelector('time').dateTime`),saved.updatedAt)
  await retakeClick('Resume Assessment')
  await until(`new URLSearchParams(location.search).get('resume')===${savedId} && ${text('Question 3 of 20')}`)
  await js('history.back()')
  await bodyTitle('Previous Assessments')
  await js('history.forward()')
  await bodyTitle('Question 3 of 20')
  await page.send('Page.reload')
  await until(`performance.getEntriesByType('navigation')[0].type==='reload' && ${text('Question 3 of 20')}`)
  await js(repoSetup)
  assert.deepEqual(await js(`repo.get(workspace,${savedId})`),saved)

  const evolutionPath = profilePath+'?view=evolution'
  await go(evolutionPath,'2 completed assessments')
  await captureSourceRead()
  await js(`(()=>{
    const period=document.querySelector('.career-profile-evolution-period select')
    period.value='3'
    period.dispatchEvent(new Event('change',{bubbles:true}))
  })()`)
  await openRetake()
  assert.equal(await js('retakeSourceRead'),retakeData.latest.session.id)
  await retakeClick('Start New Assessment')
  await dialogText('Replace your saved assessment?')
  await retakeClick('Cancel')
  await until('!'+retakeDialog)
  assert.equal(await js("document.querySelector('.career-profile-evolution-period select').value"),'3')
  assert.deepEqual(await js(`repo.get(workspace,${savedId})`),saved)
  await openRetake()
  await retakeClick('Start New Assessment')
  await dialogText('Replace your saved assessment?')
  await js(`(()=>{
    const add=IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add=function(value,...keys){
      if(value.status==='in_progress'){
        IDBObjectStore.prototype.add=add
        throw Error('Test retake write failure')
      }
      return add.call(this,value,...keys)
    }
  })()`)
  await retakeClick('Replace and Start New')
  await dialogText('Unable to start a new assessment.')
  assert.deepEqual(await js(`repo.get(workspace,${savedId})`),saved)
  await js(`(()=>{
    const start=repo.startRetake
    window.retakeCalls=0
    repo.startRetake=(...args)=>{
      retakeCalls++
      window.releaseRetake=undefined
      return new Promise(resolve=>{window.releaseRetake=resolve}).then(()=>start(...args))
    }
    const button=${retakeButton('Replace and Start New')}
    button.click();button.click();button.click()
  })()`)
  await until('window.releaseRetake')
  assert.equal(await js('retakeCalls'),1)
  assert.deepEqual(await js(`repo.get(workspace,${savedId})`),saved)
  const revised = await js(`(async()=>{
    const draft=await repo.get(workspace,${savedId})
    return repo.save(workspace,{session:draft.session,answers:new Map(draft.answers),questionIndex:3})
  })()`)
  await js('releaseRetake()')
  await dialogText('Saved progress changed. Check again before continuing.')
  assert.deepEqual(await js(`repo.get(workspace,${savedId})`),revised)
  await retakeClick('Check Again')
  await dialogText('Question 4 of 20')
  await retakeClick('Start New Assessment')
  await dialogText('Replace your saved assessment?')
  await retakeClick('Replace and Start New')
  await until('window.releaseRetake && retakeCalls===2')
  await js('releaseRetake()')
  await bodyTitle('Question 1 of 20')
  const createdId = await js("new URLSearchParams(location.search).get('resume')")
  assert.ok(createdId && ![saved.session.id,retakeData.earlier.session.id,retakeData.latest.session.id].includes(createdId))
  assert.equal(await js(text('0 of 20 questions answered')),true)
  const createdArg = JSON.stringify(createdId)
  const created = await js(`repo.get(workspace,${createdArg})`)
  assert.deepEqual(created.answers,[])
  assert.equal(await js(`repo.getSessionStatus(workspace,${savedId})`),'replaced')
  assert.deepEqual(await js(`repo.getCompleted(workspace,${earlierId})`),retakeData.earlier)
  assert.deepEqual(await js(`repo.getCompleted(workspace,${latestId})`),retakeData.latest)

  await newTab()
  await go(base+'/session?resume='+encodeURIComponent(createdId),'The saved assessment could not be found.')
  page.close()
  page=retakeFlow
  await go(savedPath,'The saved assessment could not be found.')
  await go(historyPath,'Previous Assessments')
  assert.equal(await js("document.querySelectorAll('.career-profile-assessment-row').length"),2)
  await go(evolutionPath,'2 completed assessments')
  await js(repoSetup)
  const soonDeleted = await js("repo.save(workspace,make('retake-draft-deletion'))")
  await openRetake()
  await dialogText('1 of 20 questions answered')
  await newTab()
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(retakeData.workspace)})`
  })
  await go(base,'Assessment in Progress')
  await open()
  await click('Delete Assessment')
  await until('!'+modal)
  page.close()
  page=retakeFlow
  await dialogText('Saved progress changed. Check again before continuing.')
  assert.equal(await js(`!!${retakeButton('Resume Assessment')}`),false)
  assert.equal(await js(`repo.getSessionStatus(workspace,${JSON.stringify(soonDeleted.session.id)})`),'deleted')
  await retakeClick('Cancel')
  await js(`(async()=>{
    const {session}=await repo.get(workspace,${createdArg})
    await repo.complete(workspace,{ ...make(session.id,true), session })
  })()`)
  await go(earlierProfile,'Selected assessment:')
  assert.equal(await js('new URLSearchParams(location.search).get("assessment")'),retakeData.earlier.session.id)
  await go(historyPath,'Previous Assessments')
  assert.equal(await js("document.querySelectorAll('.career-profile-assessment-row').length"),3)
  await go(evolutionPath,'3 completed assessments')
  console.log('PASS all Retake entry points, verified exact source and draft, Escape and focus, resume and history navigation, failed and atomic replacement, duplicate clicks, workspace isolation, and completed-only history')

  await go(historyPath,'Previous Assessments')
  await js(repoSetup)
  await js(`(async()=>{
    const { careerProfileService }=await importAppModule('/src/services/careerProfile/careerProfileService.js')
    const current=careerProfileService.current
    window.profileRecoveryRequests=[]
    careerProfileService.current=async (...args)=>{
      profileRecoveryRequests.push(args[2] ?? null)
      const result=await current(...args)
      if(profileRecoveryRequests.length===1){
        window.failedSource=result.selected.sessionId
        return {...result,status:'failed',reason:'analysis-read-failure',retryable:true,retake:undefined}
      }
      return result
    }
    Array.from(document.querySelectorAll('.career-profile-breadcrumb a'))
      .find(link=>link.textContent==='My Career Profile').click()
  })()`)
  await bodyTitle('Unable to Load Analysis')
  assert.equal(await js(text('View Results')),true)
  assert.equal(await js(text('Retake Assessment')),false)
  await js("repo.complete(workspace,make('newly-completed-during-recovery',true))")
  await js("repo.save(workspace,make('draft-preserved-during-recovery'))")
  const recoveryRecords=await js('readAll()')
  await js(`(()=>{
    const retry=document.querySelector('.career-profile-recovery button')
    retry.click();retry.click()
  })()`)
  await bodyTitle('Your assessment analysis is unavailable.')
  assert.deepEqual(await js('profileRecoveryRequests'),[null,createdId])
  assert.equal(await js('failedSource'),createdId)
  assert.equal(await js("document.querySelector('.career-profile-actions a').pathname"),base+'/results/'+createdId)
  assert.equal(await js('document.activeElement.id'),'career-profile-title')

  await openRetake()
  await js(`(()=>{
    const read=repo.wasCompletedDeleted
    window.restoreMarkerRead=()=>{repo.wasCompletedDeleted=read}
    repo.wasCompletedDeleted=async ()=>{throw Error('Injected background marker failure')}
    window.dispatchEvent(new Event('focus'))
  })()`)
  await bodyTitle('Unable to Read Assessments')
  assert.equal(await js(retakeDialog),null)
  assert.equal(await js(text('View Results')),false)
  assert.equal(await js(text('Retake Assessment')),false)
  await js("restoreMarkerRead();document.querySelector('.career-profile-recovery button').click()")
  await bodyTitle('Your assessment analysis is unavailable.')
  assert.deepEqual(await js('profileRecoveryRequests'),[null,createdId,createdId])
  assert.deepEqual(await js('readAll()'),recoveryRecords)

  await go(profilePath+'?view=compare','Compare Assessments')
  await js(repoSetup)
  await js(`(async()=>{
    const { careerProfileService }=await importAppModule('/src/services/careerProfile/careerProfileService.js')
    window.missingComparisons=0
    careerProfileService.compare=async ()=>{
      missingComparisons++
      return {status:'failed',reason:'missing-record'}
    }
    const [left,right]=${compareForm}.querySelectorAll('select')
    for(const [select,id] of [[left,${latestId}],[right,${earlierId}]]){
      select.value=id
      select.dispatchEvent(new Event('change',{bubbles:true}))
    }
    ${compareForm}.querySelector('button[type=submit]').click()
  })()`)
  await bodyTitle('A selected assessment is no longer available.')
  await delay(200)
  assert.equal(await js('missingComparisons'),1)
  assert.equal(await js("document.querySelectorAll('.career-profile-compare-form a').length"),0)
  console.log('PASS unchanged focus refresh preserves the modal, rapid recovery retries keep the exact eligible assessment, and stale comparison listings do not loop')

  await newTab()
  const revokedHistory=page
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(retakeData.workspace)})`
  })
  await go(historyPath,'Previous Assessments')
  await js(repoSetup)
  await holdProfileResponse('history')
  await js("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
  await until('window.releaseProfileResponse')
  await newTab()
  const revokedProfile=page
  await page.send('Page.addScriptToEvaluateOnNewDocument',{
    source:`sessionStorage.setItem('ai-career.cv-workspace',${JSON.stringify(retakeData.workspace)})`
  })
  await go(earlierProfile,'Your assessment analysis is unavailable.')
  await js(repoSetup)
  await holdProfileResponse('current')
  await js("document.querySelector('.career-profile-recovery button').click()")
  await until('window.releaseProfileResponse')
  page=retakeFlow
  await js(`localStorage.setItem(${JSON.stringify('ai-career.cv-workspace-ended.'+retakeData.workspace)},'1')`)
  page=revokedProfile
  await bodyTitle('Assessment Not Found')
  await releaseProfileResponse()
  assert.notEqual(await js(tabOwn),retakeData.workspace)
  assert.equal(await js("document.querySelector('.career-profile-information time')"),null)
  assert.equal(await js(text('View Results')),false)
  assert.equal(await js(text('Retake Assessment')),false)
  revokedProfile.close()
  page=revokedHistory
  await bodyTitle('No Assessments Yet')
  await releaseProfileResponse()
  assert.notEqual(await js(tabOwn),retakeData.workspace)
  assert.equal(await js("document.querySelectorAll('.career-profile-assessment-row').length"),0)
  revokedHistory.close()
  console.log('PASS persisted pageshow preserves focus and open dialogs, and a workspace change aborts pending history and analysis responses')

  await newTab()
  await page.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]})
  await page.send('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:1,mobile:false})
  const pressButton = (selector, label) => js(`Array.from(document.querySelectorAll(${JSON.stringify(selector)}))
    .find(button=>button.textContent.trim()===${JSON.stringify(label)}).click()`)
  const sessionButtons = '.career-test-session-navigation button'
  const saveExit = async () => {
    await pressButton(sessionButtons,'Save & Exit')
    await bodyTitle('Save & Exit?')
    await pressButton('.career-test-save-exit-dialog:modal button','Save & Exit')
    await bodyTitle('Assessment in Progress')
  }
  await go(base,'Start Assessment')
  await followLink('Start Assessment')
  await bodyTitle('Question 1 of 20')
  assert.equal(await js(text('0 of 20 questions answered')),true)
  assert.equal(await js("getComputedStyle(document.querySelector('.career-test')).colorScheme"),'dark')
  assert.equal(await js('document.documentElement.scrollWidth===innerWidth'),true)
  await js(repoSetup)
  await choose()
  await next()
  await bodyTitle('Question 2 of 20')
  await saveExit()
  const originalDraft=await js('repo.getLatest(workspace)')
  assert.equal(originalDraft.questionIndex,1)
  assert.equal(originalDraft.answers.length,1)
  await pressButton('.career-test-assessment-resume-actions button','Start New')
  await bodyTitle('Start a new assessment?')
  await pressButton('.career-test-save-exit-dialog:modal button','Cancel')
  assert.deepEqual(await js('repo.getLatest(workspace)'),originalDraft)
  await pressButton('.career-test-assessment-resume-actions button','Start New')
  await bodyTitle('Start a new assessment?')
  await pressButton('.career-test-save-exit-dialog:modal button','Start New')
  await bodyTitle('Question 1 of 20')
  assert.equal(await js(text('0 of 20 questions answered')),true)
  await choose()
  await next()
  await bodyTitle('Question 2 of 20')
  await saveExit()
  const resumedDraft=await js('repo.getLatest(workspace)')
  assert.notEqual(resumedDraft.session.id,originalDraft.session.id)
  await followLink('Resume')
  await until("location.pathname==='/career-test/assessment/session' && document.querySelector('fieldset') && "+text('Question 2 of 20'))
  assert.equal(await js("new URLSearchParams(location.search).get('resume')"),resumedDraft.session.id)
  assert.equal(await js(text('1 of 20 questions answered')),true)
  await pressButton(sessionButtons,'Previous')
  await bodyTitle('Question 1 of 20')
  assert.equal(await js("document.querySelector('fieldset input:checked').value"),resumedDraft.answers[0][1][0])
  for (let question=2;question<=20;question++){
    await next()
    await bodyTitle(`Question ${question} of 20`)
  }
  await pressButton(sessionButtons,'Submit')
  await bodyTitle('Incomplete Assessment')
  assert.equal(await js("document.querySelectorAll('dialog:modal [aria-label^=Question]').length"),19)
  assert.equal(await js(`(() => {
    const dialog=document.querySelector('.career-test-incomplete-dialog:modal')
    const box=dialog.getBoundingClientRect()
    return box.left>=0 && box.right<=innerWidth && box.top>=0 && box.bottom<=innerHeight &&
      getComputedStyle(dialog).colorScheme==='dark' && dialog.contains(document.activeElement)
  })()`),true)
  await pressButton('.career-test-incomplete-dialog:modal button','Continue')
  await bodyTitle('Question 2 of 20')
  for (let question=2;question<=20;question++){
    await js(`(()=>{
      const field=document.querySelector('fieldset textarea')
      if(field){
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,'A local browser regression answer.')
        field.dispatchEvent(new Event('input',{bubbles:true}))
      }else{
        document.querySelector('fieldset label').click()
      }
    })()`)
    await bodyTitle(`${question} of 20 questions answered`)
    if(question<20){
      await next()
      await bodyTitle(`Question ${question+1} of 20`)
    }
  }
  await pressButton(sessionButtons,'Submit')
  await bodyTitle('Submit Assessment?')
  assert.equal(await js("document.activeElement.textContent"),'Cancel')
  await screenshot('dark-assessment-submit-mobile',390,844)
  await pressButton('.career-test-submit-dialog:modal button','Submit')
  await bodyTitle('Assessment Completed!')
  const submittedId=JSON.stringify(resumedDraft.session.id)
  const submittedRecord=await js(`repo.getCompleted(workspace,${submittedId})`)
  assert.equal(submittedRecord.progress.answeredQuestions,20)
  assert.equal(await js(`repo.save(workspace,make(${submittedId})).then(()=>false,()=>true)`),true)
  assert.deepEqual(await js(`repo.getCompleted(workspace,${submittedId})`),submittedRecord)
  await followLink('View Results')
  await bodyTitle('Analysis Unavailable')
  assert.equal(await js('location.pathname'),base+'/results/'+encodeURIComponent(resumedDraft.session.id))
  assert.equal(await js(text('20 of 20 questions answered')),true)
  console.log('PASS narrow dark Assessment flow, generation, Start New, Save & Exit, exact Resume, navigation, incomplete validation, 100% progress, actual submission, immutable completion, and Results identity')

  const guidancePath = '/career-test/guidance?'+new URLSearchParams({ assessment: resumedDraft.session.id })
  await go(guidancePath,'Personalized guidance is currently unavailable')
  assert.equal(await js("new URL(document.querySelector('.career-guidance-action').href).searchParams.get('assessment')"),resumedDraft.session.id)
  assert.equal(await js(text('View My Guidance')),false)
  assert.equal(await js(text('A local browser regression answer.')),false)
  await followLink('View My Career Profile')
  await until("location.pathname==='/career-test/profile' && "+text('Selected assessment:'))
  await go('/career-test/guidance?assessment=not-completed','The selected assessment could not be found.')
  assert.equal(await js(text('View My Career Profile')),false)
  console.log('PASS verified Guidance source links to the same Profile with honest availability and no fallback for an unknown source')

  assert.equal(errors.length, 0, JSON.stringify(errors.map(error => error.args?.[0]?.value ?? error.exceptionDetails?.text ?? error.entry?.text)))
} finally {
  page?.close()
  await browser.send('Target.disposeBrowserContext',{browserContextId})
  browser.close()
}

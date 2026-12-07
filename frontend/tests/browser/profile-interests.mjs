import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import { verifyCareerGuidance } from './career-guidance.mjs'
const port=process.env.ASSESSMENT_CHROME_DEBUG_URL ?? 'http://127.0.0.1:9425'
const origin=process.env.ASSESSMENT_DEV_URL ?? 'http://127.0.0.1:5233'
const errors=[]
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
        (msg.method==='Log.entryAdded'&&msg.params.entry.level==='error')) errors.push(msg.params)
  }
  return {send,close:()=>ws.close()}
}
const json=async path=>(await fetch(port+path,{headers:{Connection:'close'}})).json()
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

const preview='/career-test/profile-preview/'
const resize=(width,height)=>page.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
const appearance = value => page.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value}]})
const moduleScheme = "getComputedStyle(document.querySelector('.career-test')).colorScheme"
const profileViewports = [[320,568],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]
const capture = async name => {
  if (!process.env.ASSESSMENT_SCREENSHOT_DIR) return
  const {data}=await page.send('Page.captureScreenshot',{format:'png'})
  writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/'+name+'.png',Buffer.from(data,'base64'))
}
const luminance = String.raw`color=>color.match(/\d+/g).slice(0,3).map(value=>Number(value)/255)
  .map(value=>value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4)
  .reduce((sum,value,index)=>sum+value*[0.2126,0.7152,0.0722][index],0)`
const contrast = `((first,second)=>{
  const luminance=${luminance}
  const foreground=luminance(first),background=luminance(second)
  return (Math.max(foreground,background)+0.05)/(Math.min(foreground,background)+0.05)
})`
const readable = selector => js(`Array.from(document.querySelectorAll(${JSON.stringify(selector)}),element=>{
  let surface=element
  while (surface && getComputedStyle(surface).backgroundColor==='rgba(0, 0, 0, 0)') surface=surface.parentElement
  return ${contrast}(getComputedStyle(element).color,getComputedStyle(surface).backgroundColor)
})`)
async function checkReadability(selector, description) {
  const ratios=await readable(selector)
  assert.ok(ratios.length>0 && ratios.every(ratio=>ratio>=4.5),`${description}: ${ratios}`)
}
async function press(key) {
 const payload={key,code:key===' '?'Space':key,windowsVirtualKeyCode:key===' '?32:13}
 await page.send('Input.dispatchKeyEvent',{type:'keyDown',...payload,text:key==='Enter'?'\r':' ',unmodifiedText:key==='Enter'?'\r':' '})
 await page.send('Input.dispatchKeyEvent',{type:'keyUp',...payload})
}
const layout = `(() => {
  const panel=document.querySelector('.career-profile-panel')
  const boxes=[...document.querySelectorAll('.career-profile-card')].map(card=>card.getBoundingClientRect())
  return document.documentElement.scrollWidth===innerWidth && panel.scrollWidth<=panel.clientWidth &&
    [...document.querySelectorAll('.career-profile-card,.career-profile-card-content,.career-profile-information,.career-profile-actions,.career-profile-breadcrumb')].every(e=>e.scrollWidth<=e.clientWidth+1) &&
    boxes.every((box,i)=>box.left>=0&&box.right<=innerWidth+1&&
      (!i||boxes[i-1].bottom<=box.top||boxes[i-1].right<=box.left)) &&
    [...document.querySelectorAll('.career-profile-card h2 button,.career-profile-actions > .career-test-completion-button')].every(b=>b.getBoundingClientRect().height>=44)
})()`


try {
  await newTab()
  await go(preview+'interests-complete','Designing systems')
  const databases=await js('indexedDB.databases()')
  const section="document.querySelector('.career-profile-interests')"
  const button=`${section}.closest('.career-profile-card').querySelector('h2 button')`
  assert.equal(await js(button+".getAttribute('aria-expanded')"),'true')
  await js(button+'.focus()')
  await press('Enter')
  await until(button+".getAttribute('aria-expanded')==='false'")
  assert.equal(await js(button+'===document.activeElement'),true)
  assert.equal(await js(button+".matches(':focus-visible')"),true)
  assert.equal(await js("document.querySelectorAll('.career-profile-card h2 button[aria-expanded=true]').length"),4)
  await press(' ')
  await until(button+".getAttribute('aria-expanded')==='true'")
  for (const [width,height] of [[320,568],[390,844],[768,1024],[1440,900],[1920,1080]]) {
    await resize(width,height)
    await until(layout)
    const columns=await js(`getComputedStyle(${section}.querySelector('.career-profile-groups')).gridTemplateColumns.split(' ').filter(track=>parseFloat(track)>0).length`)
    assert.equal(columns,width<500?1:2)
    if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
      const clip=await js(`(() => {
        document.activeElement.blur()
        const rect=${section}.closest('.career-profile-card').getBoundingClientRect()
        return {x:0,y:Math.floor(rect.top+scrollY),width:innerWidth,height:Math.ceil(rect.height)+1,scale:1}
      })()`)
      const {data}=await page.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip})
      writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/interests-'+width+'.png',Buffer.from(data,'base64'))
    }
  }
  assert.equal(await js(`Array.from(${section}.querySelectorAll('.career-profile-interest-panel')).every(panel=>{
    const luminance=color=>{
      const channels=color.match(/\\d+/g).slice(0,3).map(number=>{
        const value=Number(number)/255
        return value<=0.04045 ? value/12.92 : ((value+0.055)/1.055)**2.4
      })
      return channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722
    }
    const background=luminance(getComputedStyle(panel).backgroundColor)
    return Array.from(panel.querySelectorAll('h3,li,p')).every(item=>{
      const foreground=luminance(getComputedStyle(item).color)
      return (Math.max(background,foreground)+0.05)/(Math.min(background,foreground)+0.05)>=4.5
    })
  })`),true)
  console.log('PASS expandable card, keyboard focus and responsive panels from 320 to 1920 px')
  for (const [scenario,phrase] of [
    ['interests-only','Personal strengths are unavailable.'],
    ['strengths-only','Professional interests are unavailable.'],
    ['interests-explanations','Synthetic explanation without separate item lists.'],
    ['interests-empty','No explanations were provided.'],
    ['interests-unavailable','Interests and strengths are not available yet.']
  ]) await go(preview+scenario,phrase)
  await resize(320,640)
  await go(preview+'interests-multilingual','SyntheticLongStrengthWithoutSpaces')
  await until(layout)
  assert.equal(await js(`getComputedStyle(${section}.querySelector('li')).direction`),'rtl')
  assert.equal(await js(`Array.from(${section}.querySelectorAll('li,p')).every(el=>el.scrollWidth<=el.clientWidth+1)`),true)
  console.log('PASS partial, empty, unavailable and multilingual content')
  await go(preview+'interests-history?assessment=profile-fixture-1','Earlier interest in prototyping')
  assert.equal(await js(text('Designing systems')),false)
  assert.equal(await js(text('Selected assessment:')),true)
  assert.equal(await js("document.querySelector('.career-profile-information time').dateTime"), '2026-01-02T12:00:00Z')
  await go(preview+'interests-revoked','This career profile is unavailable in the current workspace.')
  assert.equal(await js(section),null)
  assert.equal(await js(text('Earlier interest in prototyping')),false)
  assert.equal(await js(text('Structured problem-solving')),false)
  const workSection = "document.querySelector('.career-profile-work-preferences')"
  const workCard = workSection + ".closest('.career-profile-card')"
  const workButton = workCard + ".querySelector('h2 button')"
  await go(preview+'preferences-complete','Quiet space for focused work')
  assert.deepEqual(await js(`Array.from(${workSection}.querySelectorAll('h3'), heading => heading.textContent)`),
    ['Work Environment', 'Work Values', 'Collaboration', 'Motivations', 'Work Preferences Explanation'])
  assert.deepEqual(await js(`Array.from(${workSection}.querySelectorAll('li'), item => item.textContent)`),
    ['Quiet space for focused work', 'Flexible work arrangements', 'Autonomy', 'Learning opportunities',
      'Shared problem-solving', 'Regular feedback', 'Solving practical problems', 'Seeing the impact of my work'])
  await js(workButton+'.focus()')
  await press('Enter')
  await until(workButton+".getAttribute('aria-expanded')==='false'")
  assert.equal(await js(`document.getElementById(${workButton}.getAttribute('aria-controls')).hidden`),true)
  assert.equal(await js(workButton+'===document.activeElement'),true)
  await press(' ')
  await until(workButton+".getAttribute('aria-expanded')==='true'")
  for (const [width,height] of [[320,568],[390,844],[768,1024],[1440,900],[1920,1080]]) {
    await resize(width,height)
    await until(layout)
    const columns=await js(`getComputedStyle(${workSection}.querySelector('.career-profile-groups')).gridTemplateColumns.split(' ').length`)
    assert.equal(columns,width<500?1:2)
    if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
      const clip=await js(`(() => {
        document.activeElement.blur()
        const rect=${workCard}.getBoundingClientRect()
        return {x:0,y:Math.floor(rect.top+scrollY),width:innerWidth,height:Math.ceil(rect.height)+1,scale:1}
      })()`)
      const {data}=await page.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip})
      writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/work-preferences-'+width+'.png',Buffer.from(data,'base64'))
    }
  }
  await resize(320,640)
  await go(preview+'preferences-partial','No work values were reported.')
  await until(layout)
  assert.equal(await js(text('Collaboration preferences are unavailable.')),true)
  assert.equal(await js(text('Motivations are unavailable.')),true)
  assert.equal(await js(`getComputedStyle(${workSection}.querySelector('li')).direction`),'rtl')
  assert.equal(await js(`Array.from(${workSection}.querySelectorAll('li')).every(el=>el.scrollWidth<=el.clientWidth+1)`),true)
  await go(preview+'preferences-unavailable','Work preferences are not available yet.')
  assert.equal(await js(`${workSection}.querySelectorAll('li').length`),0)
  await go(preview+'preferences-history?assessment=profile-fixture-1','Hands-on studio work')
  assert.equal(await js(text('Quiet space for focused work')),false)
  assert.equal(await js("document.querySelector('.career-profile-information time').dateTime"),'2026-01-02T12:00:00Z')
  await go(preview+'preferences-history','Quiet space for focused work')
  assert.equal(await js(text('Hands-on studio work')),false)
  console.log('PASS work preferences labels, supplied order, keyboard disclosure, responsive layout, RTL and long text, partial data, and historical selection')
  const insights = "document.querySelector('.career-profile-ai-insights')"
  const insightCard = insights + ".closest('.career-profile-card')"
  const insightButton = insightCard + ".querySelector('h2 button')"
  await go(preview+'insights-complete','This synthetic profile illustrates')
  assert.match(await js('document.body.innerText'),/synthetic/i)
  assert.deepEqual(await js(`Array.from(${insights}.querySelectorAll('h3'), heading => heading.textContent)`),
    ['AI Profile Summary', 'AI Interpretations', 'Development Suggestions', 'Assessment Limitations'])
  assert.equal(await js(`${insights}.querySelectorAll('p[dir="auto"]').length`),2)
  assert.equal(await js(insightButton+".getAttribute('aria-expanded')"),'true')
  await js(insightButton+'.focus()')
  await press('Enter')
  await until(insightButton+".getAttribute('aria-expanded')==='false'")
  assert.equal(await js(`document.getElementById(${insightButton}.getAttribute('aria-controls')).hidden`),true)
  assert.equal(await js(insightButton+"===document.activeElement && "+insightButton+".matches(':focus-visible')"),true)
  assert.equal(await js("document.querySelectorAll('.career-profile-card h2 button[aria-expanded=true]').length"),4)
  await press(' ')
  await until(insightButton+".getAttribute('aria-expanded')==='true'")

  for (const scheme of ['light', 'dark']) {
    await appearance(scheme)
    assert.equal(await js(`matchMedia('(prefers-color-scheme: ${scheme})').matches`),true)
    assert.equal(await js(moduleScheme),scheme)
    assert.equal(await js('getComputedStyle(document.documentElement).colorScheme'),'light')
    for (const [width,height] of [[320,568],[390,844],[500,900],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
      await resize(width,height)
      await until(layout)
      if (scheme === 'light' && process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
        const clip=await js(`(() => {
          document.activeElement.blur()
          const rect=${insightCard}.getBoundingClientRect()
          return {x:0,y:Math.floor(rect.top+scrollY),width:innerWidth,height:Math.ceil(rect.height)+1,scale:1}
        })()`)
        const {data}=await page.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip})
        writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/ai-insights-'+width+'.png',Buffer.from(data,'base64'))
      }
    }
    const ratios=await readable('.career-profile-card h2 button, .career-profile-ai-insights :is(h3,li,p,strong)')
    assert.ok(ratios.length>=5 && ratios.every(ratio=>ratio>=4.5),`${scheme} profile text contrast: ${ratios}`)
  }

  for (const [scenario,available,missing] of [
    ['insights-summary','This synthetic profile illustrates','AI interpretations are unavailable.'],
    ['insights-interpretations','turning broad ideas into concrete experiments','An AI profile summary is unavailable.'],
    ['insights-development','Try documenting the outcome','AI interpretations are unavailable.'],
    ['insights-limitations','This example reflects responses from a single assessment','Development suggestions are unavailable.'],
    ['insights-partial','No AI interpretations were provided.','Development suggestions are unavailable.'],
    ['insights-empty','No assessment-specific limitations were provided.','An AI profile summary is unavailable.'],
    ['insights-unavailable','AI insights are not available yet.','General guidance.']
  ]) {
    await go(preview+scenario,available)
    assert.equal(await js(text(missing)),true)
  }

  await resize(320,640)
  await go(preview+'insights-multilingual','SyntheticInsightWithoutSpaces')
  await until(layout)
  assert.deepEqual(await js(`Array.from(${insights}.querySelectorAll('p[dir]'),p=>getComputedStyle(p).direction)`),['rtl','ltr'])
  assert.equal(await js(`Array.from(${insights}.querySelectorAll('li,p')).every(item=>item.scrollWidth<=item.clientWidth+1)`),true)
  await go(preview+'insights-history?assessment=profile-fixture-1','hands-on prototyping')
  assert.equal(await js(text('Selected assessment:')),true)
  assert.equal(await js("document.querySelector('.career-profile-information time').dateTime"),'2026-01-02T12:00:00Z')
  assert.equal(await js(text('turning broad ideas into concrete experiments')),false)
  await go(preview+'insights-history','turning broad ideas into concrete experiments')
  assert.equal(await js(text('hands-on prototyping')),false)
  await go(preview+'insights-revoked','This career profile is unavailable in the current workspace.')
  assert.equal(await js(insights),null)
  assert.equal(await js(text('This synthetic profile illustrates')),false)
  console.log('PASS AI Insights keyboard disclosure, text contrast, both system appearance preferences, 320–1920 px layout, data states, multilingual content, history, and revocation')
  const profileHeading = "document.querySelector('.career-profile-heading h1')"
  const viewLink = "document.querySelector('.career-profile-history-link')"
  await go(preview+'history?assessment=profile-fixture-1','Selected assessment:')
  const assessmentDate = await js("document.querySelector('.career-profile-information time').dateTime")
  await js(viewLink+'.focus()')
  await press('Enter')
  await until(profileHeading+".textContent==='History & Evolution'")
  assert.equal(await js(profileHeading+'===document.activeElement'),true)
  assert.equal(await js("location.search.includes('assessment=profile-fixture-1') && location.search.includes('view=history')"),true)
  assert.equal(await js("document.querySelector('.career-profile-information time').dateTime"),assessmentDate)
  assert.equal(await js("document.querySelector('.career-profile-breadcrumb [aria-current=page]').textContent"),'History & Evolution')
  assert.deepEqual(await js("Array.from(document.querySelectorAll('.career-profile-history h2'), heading=>heading.textContent)"),
    ['Assessment History', 'Compare Results', 'Profile Evolution'])

  for (const [width,height,columns] of [[320,568,1],[390,844,1],[768,1024,2],[1024,768,3],[1440,900,3],[1920,1080,3]]) {
    await resize(width,height)
    await until(layout)
    assert.equal(await js("getComputedStyle(document.querySelector('.career-profile-history')).gridTemplateColumns.split(' ').length"),columns)
    if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
      const clip=await js(`(() => {
        document.activeElement.blur()
        const rect=document.querySelector('.career-profile-panel').getBoundingClientRect()
        return {x:0,y:Math.floor(rect.top+scrollY),width:innerWidth,height:Math.ceil(rect.height)+1,scale:1}
      })()`)
      const {data}=await page.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip})
      writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/history-evolution-'+width+'.png',Buffer.from(data,'base64'))
    }
  }

  await js('history.back()')
  await until(profileHeading+".textContent==='My Career Profile'")
  assert.equal(await js("document.querySelectorAll('.career-profile-sections > section').length"),5)
  await js('history.forward()')
  await until(profileHeading+".textContent==='History & Evolution'")
  await js(viewLink+'.focus()')
  await press('Enter')
  await until(profileHeading+".textContent==='My Career Profile'")
  assert.equal(await js('location.search'),'?assessment=profile-fixture-1')
  await go(preview+'empty?view=history','No Assessments Yet')
  assert.equal(await js("document.querySelectorAll('.career-profile-history > section').length"),3)
  await go(preview+'unauthorized?view=history','This career profile is unavailable in the current workspace.')
  assert.equal(await js("document.querySelector('.career-profile-information time')"),null)
  console.log('PASS History & Evolution keyboard and browser navigation, verified assessment context, empty and unauthorized states, and 320–1920 px layout')
  const rows = "document.querySelectorAll('.career-profile-assessment-row')"
  const total = "document.querySelector('.career-profile-assessment-summaries p')"
  const latest = "document.querySelector('.career-profile-assessment-summaries time')"
  const deleteDialog = "document.querySelector('.career-test-assessment-delete-dialog:modal')"
  const openDelete = index => js(`${rows}[${index}].querySelector('.career-test-assessment-delete-trigger').click()`)
  const dialogAction = name => js(`Array.from(${deleteDialog}.querySelectorAll('button')).find(button=>button.textContent.trim()===${JSON.stringify(name)}).click()`)
  const dateOrder = () => js(`Array.from(${rows},row=>row.querySelector('time').dateTime)`)
  await go(preview+'history?assessment=profile-fixture-3&view=assessments','Previous Assessments')
  assert.equal(await js(total+'.textContent'),'3')
  assert.deepEqual(await dateOrder(),['2026-01-04T12:00:00Z','2026-01-03T12:00:00Z','2026-01-02T12:00:00Z'])
  await js("document.querySelector('select').value='oldest';document.querySelector('select').dispatchEvent(new Event('change',{bubbles:true}))")
  await until("location.search.includes('sort=oldest') && document.querySelector('.career-profile-assessment-row time').dateTime==='2026-01-02T12:00:00Z'")
  assert.deepEqual(await dateOrder(),['2026-01-02T12:00:00Z','2026-01-03T12:00:00Z','2026-01-04T12:00:00Z'])
  assert.equal(await js(latest+'.dateTime'),'2026-01-04T12:00:00Z')
  assert.equal(await js(`${rows}[2].querySelector('.career-profile-assessment-latest').textContent`),'Latest')
  for (const [width,height] of [[320,640],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
    await resize(width,height)
    await until(layout)
    if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
      const clip=await js(`(() => {
        const rect=document.querySelector('.career-profile-panel').getBoundingClientRect()
        return {x:0,y:Math.floor(rect.top+scrollY),width:innerWidth,height:Math.ceil(rect.height)+1,scale:1}
      })()`)
      const {data}=await page.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip})
      writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/assessment-history-'+width+'.png',Buffer.from(data,'base64'))
    }
  }
  await openDelete(0)
  assert.equal(await js("document.activeElement.textContent"),'Cancel')
  assert.equal(await js(`${deleteDialog}.innerText.includes('January 2, 2026')`),true)
  await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
  await until('!'+deleteDialog)
  assert.equal(await js("document.activeElement.classList.contains('career-test-assessment-delete-trigger')"),true)
  assert.equal(await js(total+'.textContent'),'3')
  await openDelete(0)
  await dialogAction('Delete Assessment')
  await until(total+".textContent==='2'")
  assert.equal(await js(latest+'.dateTime'),'2026-01-04T12:00:00Z')
  await openDelete(1)
  await dialogAction('Delete Assessment')
  await until(total+".textContent==='1' && !location.search.includes('assessment=')")
  assert.equal(await js(latest+'.dateTime'),'2026-01-03T12:00:00Z')
  await openDelete(0)
  await dialogAction('Delete Assessment')
  await until(text('No Assessments Yet'))
  assert.equal(await js("document.querySelector('.career-profile-assessment-empty a').pathname"),'/career-test/assessment')
  await go(preview+'delete-failure?view=assessments','Previous Assessments')
  await openDelete(0)
  await dialogAction('Delete Assessment')
  await until(text('Unable to delete this assessment.'))
  assert.equal(await js(total+'.textContent'),'1')
  await go(preview+'delete-uncertain?view=assessments','Previous Assessments')
  await openDelete(0)
  await dialogAction('Delete Assessment')
  await until(text('Unable to confirm whether this assessment was deleted.'))
  await dialogAction('Check Status')
  await until(text('No Assessments Yet'))
  await go(preview+'delete-revoked?view=assessments','Previous Assessments')
  await openDelete(0)
  await dialogAction('Delete Assessment')
  await until(text('This assessment history is unavailable in the current workspace.'))
  assert.equal(await js(deleteDialog),null)
  await go(preview+'unauthorized?view=assessments','This assessment history is unavailable in the current workspace.')
  assert.equal(await js(rows+'.length'),0)
  await go(preview+'failure?view=assessments','Your completed assessments could not be read.')
  await js("document.querySelector('.career-profile-status button').click()")
  await until(text('Previous Assessments'))
  await js(`Array.from(${rows}[0].querySelectorAll('a')).find(link=>link.textContent==='Compare').click()`)
  const selectors = "document.querySelectorAll('.career-profile-compare-form select')"
  const compareButton = "document.querySelector('.career-profile-compare-form button[type=submit]')"
  const clearButton = "document.querySelector('.career-profile-compare-form button[type=button]')"
  const chooseAssessment = (index, id) => js(`${selectors}[${index}].value=${JSON.stringify(id)};
    ${selectors}[${index}].dispatchEvent(new Event('change',{bubbles:true}))`)
  const comparisonPath = scenario => preview+scenario+'?view=compare&compare=profile-fixture-1'

  await until(text('You need two completed assessments to compare results.'))
  assert.equal(await js("new URLSearchParams(location.search).get('compare')"),'profile-fixture-1')
  await go(preview+'comparison-complete?view=assessments','Previous Assessments')
  await js(`Array.from(${rows}[2].querySelectorAll('a')).find(link=>link.textContent==='Compare').click()`)
  await until(selectors+'.length===2')
  assert.equal(await js("new URLSearchParams(location.search).get('view')"),'compare')
  assert.equal(await js(selectors+'[0].value'),'profile-fixture-1')
  assert.equal(await js(selectors+'[1].value'),'')
  assert.equal(await js(compareButton+'.disabled'),true)
  await chooseAssessment(1,'profile-fixture-1')
  await until(text('Choose two different assessments.'))
  assert.equal(await js(compareButton+'.disabled'),true)
  await chooseAssessment(1,'profile-fixture-3')
  await js(compareButton+'.focus()')
  await press('Enter')
  await until(text('Comparison Results'))
  assert.equal(await js("document.activeElement.textContent"),'Comparison Results')
  assert.deepEqual(await js("Array.from(document.querySelectorAll('.career-profile-comparison-card > h3'),h=>h.textContent)"),
    ['RIASEC Comparison','Career Personality Comparison','Professional Interests Comparison','Personal Strengths Comparison','Work Preferences Comparison','AI Insights Comparison'])
  assert.deepEqual(await js("Array.from(document.querySelector('tbody tr').children,cell=>cell.textContent)"),['Realistic','0','2','+2.00'])
  for (const [width,height] of [[320,640],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
    await resize(width,height)
    await until(layout)
    if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
      await js("document.activeElement.blur();document.querySelector('.career-profile-compare-form').scrollIntoView()")
      const {data}=await page.send('Page.captureScreenshot',{format:'png'})
      writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/compare-results-'+width+'.png',Buffer.from(data,'base64'))
    }
  }
  await js(clearButton+'.click()')
  await until(selectors+"[0].value==='' && "+selectors+"[1].value==='' && !location.search.includes('compare=')")
  assert.equal(await js(text('Comparison Results')),false)
  for (const [scenario,sideB,message] of [
    ['comparison-partial','profile-fixture-3','No items were reported.'],
    ['incompatible','profile-fixture-3','These assessments do not share a verified RIASEC scoring scale and methodology.'],
    ['gaps','profile-fixture-2','Analysis is unavailable for this assessment.']
  ]) {
    await go(comparisonPath(scenario),'Compare Assessments')
    await chooseAssessment(1,sideB)
    await js(compareButton+'.click()')
    await until(text(message))
    assert.equal(await js(text('Explores practical ways to solve problems.')),true)
    if (scenario === 'incompatible') assert.equal(await js("document.querySelector('.career-profile-comparison-scores')"),null)
    if (scenario === 'gaps') assert.equal(await js("document.querySelectorAll('.career-profile-match-group').length"),0)
  }
  await resize(320,640)
  await go(comparisonPath('comparison-partial'),'Compare Assessments')
  await chooseAssessment(1,'profile-fixture-3')
  await js(compareButton+'.click()')
  await until(text('SyntheticComparisonWithoutSpaces'))
  await until(layout)
  assert.equal(await js("Array.from(document.querySelectorAll('.career-profile-comparison-card li')).some(li=>getComputedStyle(li).direction==='rtl')"),true)
  await go(comparisonPath('comparison-revoked'),'Compare Assessments')
  await chooseAssessment(1,'profile-fixture-3')
  await js(compareButton+'.click()')
  await until(text('Comparison is unavailable in the current workspace.'))
  assert.equal(await js(text('Comparison Results')),false)
  await go(preview+'comparison-complete?view=compare&compare=unverified','A selected assessment is no longer available.')
  assert.equal(await js(selectors+'[0].value'),'')
  console.log('PASS compare navigation and prefill, distinct selection, keyboard focus, ordered scores and sections, clear, partial and incompatible data, revocation, RTL, and 320–1920 px layout')

  const corrections = 'comparison-corrections'
  const differences = "Array.from(document.querySelectorAll('.career-profile-comparison-scores tbody td:last-child'),cell=>cell.firstElementChild.textContent)"
  const groups = "Array.from(document.querySelectorAll('.career-profile-match-group'),group=>Array.from(group.querySelectorAll('li'),item=>item.textContent.trim()))"
  async function openComparison(scenario, second = 'profile-fixture-3', first = 'profile-fixture-1') {
    await go(comparisonPath(scenario),'Compare Assessments')
    await chooseAssessment(0,first)
    await chooseAssessment(1,second)
    await js(compareButton+'.click()')
    await until(text('Comparison Results'))
  }

  await openComparison(corrections)
  assert.deepEqual(await js(differences),['+0.20','−0.75','0.00','—','+4.00','+0.13'])
  assert.match(await js("document.querySelector('.career-profile-comparison-scores caption').textContent"),/newer assessment score minus the older assessment score/)
  assert.equal(await js("document.querySelectorAll('.career-profile-comparison-scores .career-profile-riasec-bar').length"),11)
  assert.equal(await js("document.querySelector('.career-profile-comparison-scores td:last-child .sr-only').textContent"),'Unavailable')
  assert.deepEqual(await js(groups),[
    ['Cafe\u0301 research','تصميم الأنظمة'], ['Prototyping','Data modeling'], ['data modeling','Exploring how people use technology'],
    ['Explaining complex ideas'], ['Testing ideas systematically'], ['Structured problem-solving','Synthèse de problèmes complexes']
  ])
  assert.equal(await js("getComputedStyle(document.querySelectorAll('.career-profile-match-chips li')[1]).direction"),'rtl')
  assert.equal(await js(text('Professional competencies require independent verification.')),true)
  assert.equal(await js(`Array.from(document.querySelectorAll('.career-profile-match-group h4,.career-profile-match-chips li')).every(item=>{
    const luminance=rgb=>rgb.match(/\\d+/g).slice(0,3).map(value=>Number(value)/255)
      .map(value=>value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4)
      .reduce((sum,value,index)=>sum+value*[0.2126,0.7152,0.0722][index],0)
    const ink=luminance(getComputedStyle(item).color)
    const surface=luminance(getComputedStyle(item.matches('li')?item:item.parentElement).backgroundColor)
    return (Math.max(ink,surface)+0.05)/(Math.min(ink,surface)+0.05)>=4.5
  })`),true)
  for (const [width,height] of [[320,640],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
    await resize(width,height)
    await until(layout)
    await until("[...document.querySelectorAll('.career-profile-match-group,.career-profile-comparison-scores')].every(box=>box.scrollWidth<=box.clientWidth+1)")
    if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
      const clip=await js(`(() => {
        document.activeElement.blur()
        const top=document.querySelector('#career-profile-compared').getBoundingClientRect().top+scrollY
        const bottom=document.querySelectorAll('.career-profile-comparison-card')[3].getBoundingClientRect().bottom+scrollY
        return {x:0,y:Math.floor(top),width:innerWidth,height:Math.ceil(bottom-top),scale:1}
      })()`)
      const {data}=await page.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip})
      writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/comparison-corrections-'+width+'.png',Buffer.from(data,'base64'))
    }
  }
  await chooseAssessment(0,'profile-fixture-3')
  await chooseAssessment(1,'profile-fixture-1')
  await js(compareButton+'.click()')
  await until(text('Comparison Results'))
  assert.deepEqual(await js(differences),['+0.20','−0.75','0.00','—','+4.00','+0.13'])
  assert.deepEqual((await js(groups)).slice(1,3),[
    ['data modeling','Exploring how people use technology'], ['Prototyping','Data modeling']
  ])
  await page.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]})
  assert.equal(await js("matchMedia('(prefers-color-scheme: dark)').matches"),true)
  await resize(390,844)
  await until(layout)
  assert.deepEqual(await js(differences),['+0.20','−0.75','0.00','—','+4.00','+0.13'])
  await page.send('Emulation.setEmulatedMedia',{features:[]})
  await openComparison(corrections,'profile-fixture-2')
  assert.equal(await js(text('Both assessments recorded the same interests.')),true)
  assert.equal(await js(text('Both assessments recorded the same strengths.')),true)
  await openComparison('comparison-complete')
  assert.equal(await js(text('No shared interests.')),true)
  assert.equal(await js(text('No shared strengths.')),true)
  await openComparison('comparison-list-states','profile-fixture-2')
  assert.equal(await js(text('Assessment B’s list is unavailable.')),true)
  assert.equal(await js(text('Both assessments reported empty lists.')),true)
  assert.equal(await js("document.querySelectorAll('.career-profile-match-group').length"),3)
  await openComparison('comparison-list-states','profile-fixture-3','profile-fixture-2')
  assert.equal(await js(text('Both lists are unavailable.')),true)
  await openComparison('comparison-invalid')
  assert.equal(await js(text('Analysis could not be verified for this assessment.')),true)
  assert.equal(await js("document.querySelectorAll('.career-profile-match-group,.career-profile-comparison-scores').length"),0)
  console.log('PASS compatible signed decimal differences and reversal, missing scores, exact-text match groups, duplicates, identical and disjoint lists, missing and empty lists, invalid analysis, RTL, and layout')

  const evolutionPreview = scenario => preview+scenario+'?view=evolution'
  const timeline = "document.querySelectorAll('.career-profile-evolution-section:nth-of-type(2) .career-profile-evolution-timeline > li')"
  const chart = "document.querySelector('.career-profile-evolution-plot svg')"
  const period = "document.querySelector('.career-profile-evolution-period select')"
  const setPeriod = value => js(`${period}.value=${JSON.stringify(value)};${period}.dispatchEvent(new Event('change',{bubbles:true}))`)
  await go(preview+'evolution-complete?view=history','View Profile Evolution')
  await js("Array.from(document.querySelectorAll('a')).find(a=>a.textContent==='View Profile Evolution').click()")
  await until(text('3 completed assessments'))
  assert.equal(await js("document.querySelector('.career-profile-breadcrumb [aria-current=page]').textContent"),'Profile Evolution')
  const chronologicalDates = await js(`Array.from(${timeline},entry=>entry.querySelector('time').dateTime)`)
  assert.equal(new Set(chronologicalDates).size,3)
  assert.deepEqual(chronologicalDates,[...chronologicalDates].sort())
  assert.equal(await js(`${chart}.querySelectorAll('g[stroke] line').length`),12)
  const dimensions = "document.querySelectorAll('.career-profile-evolution-controls input')"
  assert.equal(await js(dimensions+'.length'),6)
  await js(dimensions+'[0].focus()')
  await press(' ')
  assert.equal(await js(dimensions+'[0].checked'),false)
  assert.equal(await js(`${chart}.querySelectorAll('g[stroke]').length`),5)
  await press(' ')
  await setPeriod('6')
  await until(text('2 completed assessments'))
  await setPeriod('12')
  await until(text('3 completed assessments'))
  await setPeriod('3')
  await until(text('1 completed assessment'))
  assert.equal(await js(`${chart}.querySelectorAll('g[stroke] line').length`),0)
  await setPeriod('all')
  await until(text('3 completed assessments'))
  const disclosures = "document.querySelectorAll('.career-profile-evolution-section')"
  assert.deepEqual(await js(`Array.from(${disclosures},item=>item.querySelector('summary').textContent)`),
    ['RIASEC Evolution Chart','Career Profile Timeline','Career Personality Evolution','Professional Interests Evolution',
      'Personal Strengths Evolution','Work Preferences Evolution','AI Insights Evolution'])
  await js(disclosures+"[3].querySelector('summary').focus()")
  await press('Enter')
  await until(disclosures+'[3].open')
  assert.equal(await js(disclosures+'[4].open'),false)
  assert.equal(await js(`getComputedStyle(${disclosures}[3].querySelector('li[dir=auto]')).direction`),'rtl')
  for (const [width,height] of [[320,640],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
    await resize(width,height)
    await until(`document.documentElement.scrollWidth===innerWidth &&
      [...document.querySelectorAll('.career-profile-panel,.career-profile-evolution-section,.career-profile-evolution-timeline > li')]
        .every(element=>element.scrollWidth<=element.clientWidth+1)`)
    if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
      await js("document.activeElement.blur();document.querySelector('.career-profile-heading').scrollIntoView()")
      const {data}=await page.send('Page.captureScreenshot',{format:'png'})
      writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/profile-evolution-'+width+'.png',Buffer.from(data,'base64'))
    }
  }
  assert.equal(await js(timeline+'.length'),3)
  await js(`Array.from(${timeline}[0].querySelectorAll('a')).find(link=>link.textContent==='Compare Results').click()`)
  await until(selectors+'.length===2')
  assert.equal(await js(selectors+'[0].value'),'profile-fixture-1')
  for (const scenario of ['evolution-gaps','evolution-incompatible']) {
    await go(evolutionPreview(scenario),'3 completed assessments')
    assert.equal(await js(`${chart}.querySelectorAll('g[stroke] line').length`),0)
    await js("document.querySelector('.career-profile-evolution-score-data summary').click()")
    assert.equal(await js("document.querySelector('.career-profile-evolution-table tbody tr:nth-child(2) td').textContent"),'Unavailable')
  }
  await go(evolutionPreview('empty'),'No completed assessments yet.')
  await go(evolutionPreview('evolution-revoked'),'Profile Evolution is unavailable in the current workspace.')
  assert.equal(await js("document.querySelectorAll('.career-profile-evolution-section').length"),0)
  console.log('PASS evolution period filtering, keyboard toggles and disclosures, genuine gaps, history and compare navigation, responsive RTL, empty and revoked workspaces')

  const integration = preview+'results-integration'
  const fixture = index => `profile-fixture-${index}`
  const resultsPath = (index, root = integration) => `${root}/results/${fixture(index)}`
  const link = label => `Array.from(document.querySelectorAll('a')).find(link=>link.textContent.trim()===${JSON.stringify(label)})`
  const openLink = label => js(`${link(label)}.click()`)
  const day = index => ['2026-01-02','2026-05-03','2026-09-30'][index-1]
  const profileText = index => 'Synthetic profile from assessment completed '+day(index)+'.'
  async function resultsFor(index) {
    await until(`location.pathname===${JSON.stringify(resultsPath(index))} && ${text('Your Assessment Results')} && ${text(profileText(index))}`)
    assert.equal(await js('location.search'),'')
  }
  await go(integration,profileText(3))
  await js(`${link('View Results')}.focus()`)
  await press('Enter')
  await resultsFor(3)
  await openLink('Back to My Career Profile')
  await until(text('Last assessment:'))
  await go(integration+'?assessment='+fixture(1),profileText(1))
  await openLink('View Results')
  await resultsFor(1)
  await js('history.back()')
  await until("location.search.includes('assessment=profile-fixture-1') && "+text('Selected assessment:'))
  await js('history.forward()')
  await resultsFor(1)
  await page.send('Page.reload')
  await until(`performance.getEntriesByType('navigation')[0].type==='reload' && ${text(profileText(1))}`)
  await openLink('Back to My Career Profile')
  await until("location.search.includes('assessment=profile-fixture-1') && "+text('Selected assessment:'))

  await go(integration+'?view=assessments&assessment='+fixture(2),'Previous Assessments')
  await js("document.querySelector('select').value='oldest';document.querySelector('select').dispatchEvent(new Event('change',{bubbles:true}))")
  await until(`location.search.includes('sort=oldest') && ${rows}[0].querySelector('time').dateTime==='2026-01-02T12:00:00Z'`)
  await js(`${rows}[0].querySelector('a').click()`)
  await resultsFor(1)
  await openLink('Back to Assessment History')
  await until("location.search.includes('sort=oldest') && location.search.includes('assessment=profile-fixture-2') && "+text('Previous Assessments'))
  assert.deepEqual(await dateOrder(),[1,2,3].map(index=>day(index)+'T12:00:00Z'))

  await go(integration+'?view=evolution','3 completed assessments')
  await setPeriod('6')
  await until(text('2 completed assessments'))
  await js(dimensions+'[0].click()')
  await until(dimensions+'[0].checked===false')
  await js(`${timeline}[0].querySelector('a').click()`)
  await resultsFor(2)
  await openLink('Back to Profile Evolution')
  await until(`${period}.value==='6' && ${dimensions}[0].checked===false`)
  assert.equal(await js(timeline+'.length'),2)

  await go(integration+'?view=compare','Compare Assessments')
  await chooseAssessment(0,fixture(1))
  await until(selectors+"[0].value==='profile-fixture-1'")
  await chooseAssessment(1,fixture(3))
  await until(selectors+"[1].value==='profile-fixture-3'")
  await js(compareButton+'.click()')
  await until(text('Comparison Results'))
  for (const [side,index] of [['A',1],['B',3]]) {
    await openLink('View Results for Assessment '+side)
    await resultsFor(index)
    await openLink('Back to Compare Results')
    await until(text('Comparison Results'))
    assert.deepEqual(await js(`Array.from(${selectors},select=>select.value)`),[fixture(1),fixture(3)])
  }
  await openLink('View Results for Assessment A')
  await resultsFor(1)
  for (const [width,height] of [[320,640],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
    await resize(width,height)
    await until(`document.documentElement.scrollWidth===innerWidth &&
      [...document.querySelectorAll('.career-test-results-panel,.career-test-results-section')].every(element=>element.scrollWidth<=element.clientWidth+1)`)
    if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
      await js('document.activeElement.blur();scrollTo(0,0)')
      const contentHeight=await js('document.documentElement.scrollHeight')
      const {data}=await page.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,
        clip:{x:0,y:0,width,height:contentHeight,scale:1}})
      writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/profile-results-'+width+'.png',Buffer.from(data,'base64'))
    }
  }
  await js(`window.open=()=>{
    const frame=document.body.appendChild(document.createElement('iframe'))
    const target=frame.contentWindow
    target.focus=()=>{}
    target.print=()=>{window.printedProfile=target.document.body.innerText}
    return target
  }
  Array.from(document.querySelectorAll('button')).find(button=>button.textContent.trim()==='Download Results').click()`)
  await until('window.printedProfile')
  assert.match(await js('printedProfile'),/January 2, 2026|Jan 2, 2026/)
  assert.match(await js('printedProfile'),/Synthetic profile from assessment completed 2026-01-02/)
  assert.doesNotMatch(await js('printedProfile'),/profile-fixture-|Isolated profile fixture answer|profile-analysis-/)

  await go(resultsPath(3),'Your Assessment Results')
  assert.equal(await js(text('Back to Compare Results')),false)
  await go(resultsPath(2,preview+'results-unavailable'),'Analysis Unavailable')
  assert.equal(await js(text('Download Results')),true)
  for (const [scenario,index,message] of [
    ['results-deleted',1,'Assessment Not Found'], ['unauthorized',1,'Assessment Unavailable'],
    ['results-revoked',1,'Assessment Unavailable']
  ]) {
    await go(resultsPath(index,preview+scenario),message)
    assert.equal(await js(text('Download Results')),false)
    assert.equal(await js(text('Your Assessment Results')),false)
  }
  console.log('PASS exact Profile, History, Evolution and Compare Results round trips, browser history and reload, verified export and responsive Results, unavailable and inaccessible records')

  const retakeDialog = "document.querySelector('.career-test-save-exit-dialog:modal')"
  const retakeTrigger = "document.querySelector('.career-test-results-retake')"
  const retakeAction = label => `Array.from(${retakeDialog}.querySelectorAll('button')).find(button=>button.textContent.trim()===${JSON.stringify(label)})`
  async function showRetake() {
    await until(retakeTrigger)
    await js(retakeTrigger+'.click()')
    await until(retakeAction('Start New Assessment'))
  }
  const clickRetake = label => js(retakeAction(label)+'.click()')

  for (const [scenario,dialogTitle] of [['retake-no-draft','Retake Assessment?'], ['retake-draft','Assessment in Progress']]) {
    await go(preview+scenario,'Retake Assessment')
    await showRetake()
    assert.equal(await js(retakeDialog+".querySelector('h2').textContent"),dialogTitle)
    assert.equal(await js("document.activeElement.textContent"),'Cancel')
    for (const [width,height] of [[320,568],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
      await resize(width,height)
      await until(`(() => {
        const dialog=${retakeDialog}, rect=dialog.getBoundingClientRect()
        return rect.top>=0 && rect.left>=0 && rect.bottom<=innerHeight && rect.right<=innerWidth &&
          dialog.scrollWidth<=dialog.clientWidth && document.documentElement.scrollWidth===innerWidth
      })()`)
      if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
        const {data}=await page.send('Page.captureScreenshot',{format:'png'})
        writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/'+scenario+'-'+width+'.png',Buffer.from(data,'base64'))
      }
    }
    if (scenario === 'retake-draft') {
      await clickRetake('Resume Assessment')
      await until(text('Resume would open question 3 of 20 with the saved answers.'))
      assert.equal(await js("location.pathname.includes('/assessment/session')"),false)
    } else {
      await clickRetake('Start New Assessment')
      await until(text('A new unanswered draft was created in memory.'))
      await showRetake()
      assert.equal(await js(retakeDialog+'.innerText.includes("0 of 20 questions answered")'),true)
    }
  }

  for (const [scenario,message] of [
    ['retake-generation-failure','Unable to start a new assessment.'],
    ['retake-replacement-failure','Unable to start a new assessment.'],
    ['retake-conflict','Saved progress changed. Check again before continuing.']
  ]) {
    await go(preview+scenario,'Retake Assessment')
    await showRetake()
    await clickRetake('Start New Assessment')
    await until(text('Replace your saved assessment?'))
    await clickRetake('Replace and Start New')
    await until(text(message))
    await clickRetake('Cancel')
    await showRetake()
    assert.equal(await js(retakeDialog+'.innerText.includes("2 of 20 questions answered")'),true)
    await clickRetake('Start New Assessment')
    await until(text('Replace your saved assessment?'))
    await clickRetake('Replace and Start New')
    await until(text('A new unanswered draft was created in memory.'))
  }
  await go(preview+'retake-revoked','Retake Assessment')
  await showRetake()
  await clickRetake('Start New Assessment')
  await until(text('Replace your saved assessment?'))
  await clickRetake('Replace and Start New')
  await until(text('This career profile is unavailable in the current workspace.'))
  assert.equal(await js(retakeDialog),null)
  assert.equal(await js(retakeTrigger),null)
  for (const [scenario,message] of [['retake-unavailable','Analysis Unavailable'],['retake-invalid-analysis','Unable to Load Results']]) {
    await go(resultsPath(1,preview+scenario),message)
    await showRetake()
    await clickRetake('Cancel')
  }
  await go(resultsPath(1,preview+'retake-deleted'),'Assessment Not Found')
  assert.equal(await js(retakeTrigger),null)
  console.log('PASS isolated Retake scenarios, responsive dialogs, exact resume summary, retryable generation and storage failures, draft conflict, unavailable and invalid analysis, deletion, and revocation')

  const recovery = "document.querySelector('.career-profile-recovery')"
  const recoveryTitle = label => `${recovery}?.querySelector('h2').textContent===${JSON.stringify(label)}`
  const profileActions = "document.querySelectorAll('.career-profile-actions > button,.career-profile-actions > a')"
  const readyProfile = 'Synthetic profile for someone who enjoys practical tasks.'
  await go(preview+'loading','Loading Career Profile')
  assert.equal(await js(profileActions+'.length'),0)
  await until(text(readyProfile))
  await go(preview+'complete',readyProfile)
  assert.equal(await js(recovery),null)
  await go(preview+'partial','Partial Career Profile')
  assert.equal(await js(profileActions+'.length'),2)
  await go(preview+'empty','No Assessments Yet')
  assert.equal(await js(profileActions+'.length'),0)

  await go(preview+'pending','Analysis Pending')
  assert.equal(await js(recovery+".querySelector('button').textContent"),'Check Status')
  const {nodes: recoveryNodes}=await page.send('Accessibility.getFullAXTree')
  assert.ok(recoveryNodes.some(node=>node.role?.value==='status' &&
    node.properties?.some(property=>property.name==='live' && property.value.value==='polite')))
  await js(recovery+".querySelector('button').click()")
  await until(recoveryTitle('Analysis in Progress'))
  await js(recovery+".querySelector('button').click()")
  await until(text(readyProfile))
  await go(preview+'processing','Analysis in Progress')
  await js(recovery+".querySelector('button').click()")
  await until(text(readyProfile))
  await go(preview+'unavailable','Analysis Unavailable')
  assert.equal(await js(recovery+".querySelector('button').textContent"),'Check Again')
  await js(recovery+".querySelector('button').click()")
  await until(text(readyProfile))

  const recoveryStates = [
    ['invalid','Analysis Could Not Be Verified',2,false],
    ['analysis-transport-failure','Unable to Load Analysis',2,true],
    ['failure','Unable to Read Assessments',0,true],
    ['repeated-storage-failure','Unable to Read Assessments',0,false],
    ['deletion-check-failure','Unable to Read Assessments',0,true]
  ]
  for (const [scenario,label,actions,recovers] of recoveryStates) {
    await go(preview+scenario,label)
    assert.equal(await js(profileActions+'.length'),actions)
    if (scenario === 'deletion-check-failure' || scenario === 'analysis-transport-failure') {
      assert.equal(await js(text(readyProfile)),false)
      for (const [width,height] of [[320,568],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
        await resize(width,height)
        await until(layout)
        await until(`${recovery}.scrollWidth<=${recovery}.clientWidth && ${recovery}.querySelector('button').getBoundingClientRect().height>=44`)
        if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
          await js('scrollTo(0,0)')
          const {data}=await page.send('Page.captureScreenshot',{format:'png'})
          const capture = scenario === 'deletion-check-failure' ? 'profile-recovery' : 'analysis-recovery'
          writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/'+capture+'-'+width+'.png',Buffer.from(data,'base64'))
        }
      }
    }
    await js(recovery+".querySelector('button').focus()")
    await press('Enter')
    await until(recovers ? text(readyProfile) : recoveryTitle(label))
    assert.equal(await js("document.activeElement.id"),'career-profile-title')
  }
  for (const [scenario,label] of [
    ['assessment-incompatible','Assessment Version Unavailable'],
    ['complete?assessment=unknown','Assessment Not Found'],
    ['unauthorized','Career Profile Unavailable'],
    ['revoked-during-loading','Career Profile Unavailable'],
    ['deleted-during-analysis','Assessment Not Found']
  ]) {
    await go(preview+scenario,label)
    assert.equal(await js(profileActions+'.length'),0)
    assert.equal(await js(recovery+".querySelector('button')"),null)
    assert.equal(await js(text(readyProfile)),false)
  }
  await go(preview+'stale-session?assessment=profile-fixture-1','Loading Career Profile')
  await openLink('Open a different demonstration assessment')
  await until(text('Synthetic profile from the selected assessment.'))
  await delay(1500)
  assert.equal(await js(text('Synthetic profile from the delayed assessment.')),false)
  assert.equal(await js('new URLSearchParams(location.search).get("assessment")'),'profile-fixture-3')

  await go(resultsPath(1,preview+'deletion-check-failure'),'Your saved assessment could not be read.')
  assert.equal(await js(text('Download Results')),false)
  assert.equal(await js(text('Retake Assessment')),false)
  await js("Array.from(document.querySelectorAll('button')).find(button=>button.textContent==='Try Again').click()")
  await until(text('Your Assessment Results'))

  await go(comparisonPath('history-recovery'),'Compare Assessments')
  await chooseAssessment(1,'profile-fixture-3')
  await js(compareButton+'.click()')
  await until(text('Unable to compare these assessments.'))
  assert.equal(await js(text('View Results for Assessment A')),false)
  assert.deepEqual(await js(`Array.from(${selectors},select=>select.value)`),['profile-fixture-1','profile-fixture-3'])
  await js(compareButton+'.click()')
  await until(text('Comparison Results'))
  assert.deepEqual(await js(`Array.from(${selectors},select=>select.value)`),['profile-fixture-1','profile-fixture-3'])

  await go(evolutionPreview('history-recovery'),'Unable to load profile evolution.')
  assert.equal(await js(retakeTrigger),null)
  await setPeriod('12')
  assert.equal(await js(period+'.value'),'12')
  await js("Array.from(document.querySelectorAll('button')).find(button=>button.textContent==='Try Again').click()")
  await until(text('3 completed assessments'))
  await js(dimensions+'[0].click()')
  await until(dimensions+'[0].checked===false')
  await js(period+".focus();window.dispatchEvent(new Event('focus'))")
  await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
  assert.equal(await js(period+'===document.activeElement'),true)
  assert.equal(await js(period+'.value'),'12')
  assert.equal(await js(dimensions+'[0].checked'),false)
  console.log('PASS profile and Results recovery states, safe retries, obsolete responses, responsive recovery, and preserved comparison and evolution preferences')

  for (const [preference,animation] of [['reduce','none'],['no-preference','career-test-session-spin']]) {
    await page.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:preference}]})
    await go(preview+'loading','Loading Career Profile')
    assert.equal(await js(`getComputedStyle(${recovery}.querySelector('.career-test-session-spinner')).animationName`),animation)
    await until(text(readyProfile))
  }
  await page.send('Emulation.setEmulatedMedia',{features:[]})
  console.log('PASS polite recovery status in the accessibility tree and reduced-motion spinner behavior')

  const radar="document.querySelector('.career-profile-riasec-radar svg')"
  const profileCardHeadings="document.querySelectorAll('.career-profile-card h2 button')"
  for (const scheme of ['light','dark']) {
    await appearance(scheme)
    await go(preview+'riasec-complete',readyProfile)
    assert.equal(await js(profileCardHeadings+'.length'),5)
    assert.equal(await js(`${radar}.getAttribute('aria-hidden')`),'true')
    assert.equal(await js("document.querySelectorAll('.career-profile-riasec-dimension summary').length"),6)
    assert.equal(await js(moduleScheme),scheme)
    for (const [width,height] of profileViewports) {
      await resize(width,height)
      await until(layout)
      assert.equal(await js(`${radar}.getBoundingClientRect().width<=${radar}.parentElement.clientWidth`),true)
      if ([390,1440].includes(width)) {
        await js('document.activeElement.blur();scrollTo(0,0)')
        await capture(`${scheme}-complete-profile-${width}`)
      }
    }
    await checkReadability('.career-profile-card :is(h2 button,h3,h4,p,li,summary)',`${scheme} profile text contrast`)
    assert.ok(await js(`(() => {
      const background=getComputedStyle(${radar}.parentElement).backgroundColor
      const label=getComputedStyle(${radar}.querySelector('text')).fill
      const grid=getComputedStyle(${radar}.querySelector('.career-profile-riasec-grid')).stroke
      return ${contrast}(label,background)>=4.5 && ${contrast}(grid,background)>=3
    })()`),`${scheme} radar contrast`)
    await js(`${profileCardHeadings}[0].focus()`)
    await press('Enter')
    await until(`${profileCardHeadings}[0].getAttribute('aria-expanded')==='false'`)
    await appearance(scheme==='dark'?'light':'dark')
    assert.equal(await js(`${profileCardHeadings}[0].getAttribute('aria-expanded')`),'false')
    assert.equal(await js(`document.activeElement===${profileCardHeadings}[0]`),true)
    assert.equal(await js(`${profileCardHeadings}[4].getAttribute('aria-expanded')`),'true')
  }

  await appearance('dark')
  await go(preview+'history?assessment=profile-fixture-1&view=history','View Profile Evolution')
  await checkReadability('.career-profile-history :is(h2,p,a)','Dark History & Evolution text contrast')
  await go(preview+'history?assessment=profile-fixture-1&view=assessments','Previous Assessments')
  for (const [width,height] of profileViewports) {
    await resize(width,height)
    await until(layout)
  }
  await checkReadability('.career-profile-assessment-row :is(time,a,button,.career-profile-assessment-latest)','Dark assessment history text contrast')

  for (const [scenario,phrase] of [['loading','Loading Career Profile'],['partial','Partial Career Profile'],
    ['empty','No Assessments Yet'],['pending','Analysis Pending'],['processing','Analysis in Progress'],
    ['unavailable','Analysis Unavailable'],['invalid','Analysis Could Not Be Verified']]) {
    await resize(320,568)
    await go(preview+scenario,phrase)
    await until(layout)
    await checkReadability('.career-profile-panel :is(h1,h2 button,.career-profile-recovery h2,.career-profile-recovery p)',`Dark ${scenario} text contrast`)
  }

  for (const [path,phrase,dialog,triggerSelector] of [
    [preview+'history?view=assessments','Previous Assessments',deleteDialog,'.career-test-assessment-delete-trigger'],
    [preview+'retake-draft','Retake Assessment',retakeDialog,'.career-test-results-retake']
  ]) {
    await go(path,phrase)
    const trigger=`document.querySelector(${JSON.stringify(triggerSelector)})`
    await js(`${trigger}.focus();${trigger}.click()`)
    await until(dialog)
    assert.equal(await js('document.activeElement.textContent'),'Cancel')
    for (const [width,height] of profileViewports) {
      await resize(width,height)
      await until(`(() => {
        const dialog=${dialog}, box=dialog.getBoundingClientRect()
        return box.top>=0 && box.bottom<=innerHeight && box.left>=0 && box.right<=innerWidth &&
          dialog.scrollWidth<=dialog.clientWidth && getComputedStyle(dialog).colorScheme==='dark'
      })()`)
    }
    await checkReadability('dialog:modal :is(h2,p,button)','Dark assessment dialog text contrast')
    await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
    await until(`${dialog}===null && document.activeElement===${trigger}`)
  }
  console.log('PASS all five profile sections, radar and responsive layout in both themes, dark history and status states, dialog contrast, and focus restoration')

  await go(preview+'deletion-check-failure','Unable to Read Assessments')
  assert.equal(await js(moduleScheme),'dark')
  for (const [width,height] of [[390,844],[1440,900]]) {
    await resize(width,height)
    await until(layout)
    if (process.env.ASSESSMENT_SCREENSHOT_DIR) {
      const {data}=await page.send('Page.captureScreenshot',{format:'png'})
      writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/dark-profile-recovery-'+width+'.png',Buffer.from(data,'base64'))
    }
  }
  const recoveryRatios=await readable('.career-profile-recovery :is(h2,p,button)')
  assert.ok(recoveryRatios.length>=3 && recoveryRatios.every(ratio=>ratio>=4.5),`Dark recovery text contrast: ${recoveryRatios}`)

  await openComparison(corrections)
  for (const [width,height] of profileViewports) {
    await resize(width,height)
    await until(layout)
  }
  await appearance('light')
  assert.deepEqual(await js(`Array.from(${selectors},select=>select.value)`),['profile-fixture-1','profile-fixture-3'])
  await appearance('dark')
  assert.deepEqual(await js(differences),['+0.20','−0.75','0.00','—','+4.00','+0.13'])
  const compareRatios=await readable('.career-profile-comparison-scores tbody td:last-child, .career-profile-match-chips li')
  assert.ok(compareRatios.length>6 && compareRatios.every(ratio=>ratio>=4.5),`Dark comparison text contrast: ${compareRatios}`)

  await go(evolutionPreview('evolution-complete'),'3 completed assessments')
  await setPeriod('6')
  await until(text('2 completed assessments'))
  await js(dimensions+'[0].focus()')
  await press(' ')
  await appearance('light')
  assert.equal(await js(period+'.value'),'6')
  assert.equal(await js(dimensions+'[0].checked'),false)
  assert.equal(await js(dimensions+'[0]===document.activeElement'),true)
  await appearance('dark')
  await press(' ')
  await setPeriod('all')
  await until(text('3 completed assessments'))
  await js("document.querySelector('.career-profile-evolution-score-data summary').click()")
  const scoreTable="document.querySelector('.career-profile-evolution-table')"
  for (const [width,height] of [[320,568],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
    await resize(width,height)
    await until(`document.documentElement.scrollWidth===innerWidth && ${scoreTable}.getBoundingClientRect().right<=innerWidth`)
    if (width===320) {
      assert.equal(await js(`${scoreTable}.scrollWidth>${scoreTable}.clientWidth`),true)
      await js(`${scoreTable}.focus();${scoreTable}.scrollLeft=${scoreTable}.scrollWidth`)
      assert.equal(await js(`${scoreTable}===document.activeElement && ${scoreTable}.scrollLeft>0`),true)
    }
    if (process.env.ASSESSMENT_SCREENSHOT_DIR && [390,1440].includes(width)) {
      await js("document.activeElement.blur();document.querySelector('.career-profile-heading').scrollIntoView()")
      const {data}=await page.send('Page.captureScreenshot',{format:'png'})
      writeFileSync(process.env.ASSESSMENT_SCREENSHOT_DIR+'/dark-evolution-'+width+'.png',Buffer.from(data,'base64'))
    }
  }
  const strokes=await js(`Array.from(${chart}.querySelectorAll('g[stroke]'),series=>{
    const point=getComputedStyle(series.querySelector('circle'))
    return ${contrast}(point.stroke,point.fill)
  })`)
  assert.ok(strokes.length===6 && strokes.every(ratio=>ratio>=3),`Dark chart series contrast: ${strokes}`)
  assert.ok(await js(`(() => {
    const colors=getComputedStyle(${period})
    return ${contrast}(colors.borderColor,colors.backgroundColor)>=3
  })()`))
  for (const scheme of ['dark','light']) {
    await appearance(scheme)
    assert.ok(await js(`${contrast}(getComputedStyle(${chart}.querySelector(':scope > line')).stroke,
      getComputedStyle(${chart}.closest('.career-profile-card')).backgroundColor)>=3`),`${scheme} evolution grid contrast`)
  }

  await appearance('dark')
  await resize(320,568)
  await go(resultsPath(3),'Your Assessment Results')
  const recommendation="document.querySelector('.career-test-recommendation-dialog:modal')"
  const recommendationTrigger="document.querySelector('.career-test-results-career-trigger')"
  await until(recommendationTrigger)
  await js(`${recommendationTrigger}.focus();${recommendationTrigger}.click()`)
  await until(recommendation)
  await js(`window.themeDialog=${recommendation};window.themeFocus=document.activeElement;void 0`)
  assert.equal(await js('themeDialog.contains(themeFocus)'),true)
  const dialogFits=`(() => {
    const box=${recommendation}.getBoundingClientRect()
    return box.left>=0 && box.right<=innerWidth && box.top>=0 && box.bottom<=innerHeight
  })()`
  assert.equal(await js(dialogFits),true)
  const darkDialog=await js('getComputedStyle(themeDialog).backgroundColor')
  const darkBackdrop=await js("getComputedStyle(themeDialog,'::backdrop').backgroundColor")
  await appearance('light')
  assert.equal(await js(`${recommendation}===themeDialog && document.activeElement===themeFocus`),true)
  assert.notEqual(await js('getComputedStyle(themeDialog).backgroundColor'),darkDialog)
  assert.notEqual(await js("getComputedStyle(themeDialog,'::backdrop').backgroundColor"),darkBackdrop)
  await appearance('dark')
  await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
  await until(`${recommendation}===null && document.activeElement===${recommendationTrigger}`)

  await js("document.querySelector('button[aria-label=\"Open navigation menu\"]').click()")
  await until("document.querySelector('.dashboard-sidebar-dialog:modal')")
  assert.equal(await js("document.activeElement.matches('.sidebar-close-button')"),true)
  const menuRatios=await readable('.dashboard-sidebar-dialog:modal :is(.sidebar-link, .sidebar-language-options button)')
  assert.ok(menuRatios.length>2 && menuRatios.every(ratio=>ratio>=4.5),`Dark navigation contrast: ${menuRatios}`)
  await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
  await until("document.querySelector('.dashboard-sidebar-dialog:modal')===null")
  console.log('PASS system appearance, dark recovery and comparisons, chart contrast and narrow score table scrolling, and dialog and menu focus')

  assert.deepEqual(await js('indexedDB.databases()'),databases)
  for (const scheme of ['light','dark']) {
    await appearance(scheme)
    await go('/career-test','Discover Who You')
    await until("document.querySelector('a[href=\"/career-test/profile\"]')")
    await js("document.querySelector('a[href=\"/career-test/profile\"]').click()")
    await until("location.pathname==='/career-test/profile' && "+text('No Assessments Yet'))
    assert.equal(await js(moduleScheme),scheme)
  }
  assert.equal(errors.length,0)
  console.log('PASS synthetic storage isolation, genuine Homepage and My Career Profile navigation in both themes, and no browser errors')
  await verifyCareerGuidance({ go, js, until, press, page, appearance, resize, readable, capture })
  assert.equal(errors.length,0)
} finally {
  page?.close()
  await browser.send('Target.disposeBrowserContext',{browserContextId})
  browser.close()
}

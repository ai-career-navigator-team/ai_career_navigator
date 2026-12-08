import assert from 'node:assert/strict'

const path = '/career-test/guidance'
const preview = '/career-test/guidance-preview/'
const overviewAction = "document.querySelector('.career-guidance-action')"

export async function verifyCareerGuidance({ go, js, until, press, page, appearance, resize, readable, capture }) {
  await appearance('light')
  await resize(390,844)
  await go('/career-test','Discover Who You')
  await js(`document.querySelector('a[href="${path}"]').focus()`)
  await press('Enter')
  await until(`location.pathname===${JSON.stringify(path)} && ${overviewAction}?.textContent.includes('Start Assessment')`)
  assert.deepEqual(await js("Array.from(document.querySelectorAll('.career-guidance-breadcrumb li'),item=>item.textContent.trim())"),
    ['Home','AI Career Test','Career Guidance'])
  await until("document.activeElement.matches('.career-guidance-heading h1')")
  assert.equal(await js("document.querySelector('.career-guidance-demo')"),null)
  assert.equal(await js("document.querySelectorAll('.career-guidance-card a,.career-guidance-card button').length"),0)
  await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9})
  assert.equal(await js(`document.activeElement===${overviewAction} && document.activeElement.matches(':focus-visible')`),true)
  await capture('guidance-no-assessment-390')
  await press('Enter')
  await until("location.pathname==='/career-test/assessment' && document.body.innerText.includes('Start Assessment')")
  console.log('PASS Guidance keyboard navigation from the existing Homepage to the genuine empty route and Assessment')

  const databases=await js('indexedDB.databases()')
  await go(preview+'overview','Start by exploring roles that combine research and problem-solving')
  const cardTitles=await js("Array.from(document.querySelectorAll('.career-guidance-card h3'),heading=>heading.textContent)")
  assert.deepEqual(cardTitles,['Recommended Career Paths','Career Goals','Skills to Develop','Action Plan','Learning Resources','AI Career Advisor'])
  assert.equal(await js("document.querySelector('#guidance-archive-title').textContent"),'Guidance History & Saved Plans')
  for (const scheme of ['light','dark']) {
    await appearance(scheme)
    assert.equal(await js("getComputedStyle(document.querySelector('.career-test')).colorScheme"),scheme)
    for (const [width,height,columns] of [[320,568,1],[390,844,1],[768,1024,2],[1440,900,3]]) {
      await resize(width,height)
      await until(`(() => {
        const cards=document.querySelector('.career-guidance-cards')
        return getComputedStyle(cards).gridTemplateColumns.split(' ').length===${columns} &&
          document.documentElement.scrollWidth===innerWidth &&
          Array.from(document.querySelectorAll('.career-guidance-overview,.career-guidance-cards,.career-guidance-card,.career-guidance-archive'))
            .every(box=>box.scrollWidth<=box.clientWidth+1 && box.getBoundingClientRect().right<=innerWidth)
      })()`)
      if ([390,1440].includes(width)) {
        await js('document.activeElement.blur();scrollTo(0,0)')
        await capture(`guidance-${scheme}-${width}`)
      }
    }
    const ratios=await readable('.career-guidance :is(h1,h2,h3,p,strong,dt,.career-guidance-icon,.career-guidance-action)')
    assert.ok(ratios.length>20 && ratios.every(ratio=>ratio>=4.5),`${scheme} Guidance contrast: ${ratios}`)
    assert.equal(await js(`getComputedStyle(${overviewAction}).backgroundColor===getComputedStyle(document.querySelector('.career-guidance-icon')).color`),true)
  }
  await js(`${overviewAction}.focus()`)
  await appearance('light')
  assert.equal(await js(`document.activeElement===${overviewAction}`),true)
  await press('Enter')
  await until("location.hash==='#guidance-sections' && document.activeElement.id==='guidance-sections'")
  console.log('PASS Guidance card layout at four widths, both system themes, text and icon contrast, and keyboard access to the overview')


  const goals = "document.querySelectorAll('.career-guidance-card')[1]"
  const skills = "document.querySelectorAll('.career-guidance-card')[2]"
  const tasks = "document.querySelectorAll('.career-guidance-card')[3]"

  async function enterTitle(card,title){
    await js(`(()=>{
      const input=${card}.querySelector('input[type=text]')
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,'value'
      ).set.call(input,${JSON.stringify(title)})
      input.dispatchEvent(new Event('input',{bubbles:true}))
    })()`)

    await until(`!${card}.querySelector('button[type=submit]').disabled`)
    await js(`${card}.querySelector('button[type=submit]').click()`)
  }

  await enterTitle(goals,'Build portfolio')
  await until(`${goals}.innerText.includes('Build portfolio')`)

  await js(`${goals}.querySelector('[aria-label="Edit Build portfolio"]').click()`)
  await enterTitle(goals,'Build AI portfolio')

  await until(`${goals}.innerText.includes('Build AI portfolio')`)

  await js(`${goals}.querySelector('[aria-label="Goal achieved: Build AI portfolio"]').click()`)

  await until(`${goals}.querySelector('progress').value===1`)

  await js(`${goals}.querySelector('[aria-label="Remove Build AI portfolio"]').click()`)

  await until(`!${goals}.innerText.includes('Build AI portfolio') && ${goals}.querySelector('progress').value===0`)

  await js(`(()=>{
    const select=${skills}.querySelector('select')
    select.value='high'
    select.dispatchEvent(new Event('change',{bubbles:true}))
  })()`)

  await until(`${skills}.querySelector('select').value==='high'`)

  await js(`${skills}.querySelector('input[type=checkbox]').click()`)
  await until(`${skills}.querySelector('progress').value===1`)

  await enterTitle(tasks,'Complete practice project')
  await until(`${tasks}.innerText.includes('Complete practice project')`)

  await js(`${tasks}.querySelector('[aria-label="Task completed: Complete practice project"]').click()`)
  await until(`${tasks}.querySelector('progress').value===1`)

  await go(preview+'overview','Start by exploring roles that combine research and problem-solving')

  await until(`!${tasks}.innerText.includes('Complete practice project') && ${skills}.querySelector('progress').value===0`)

  assert.deepEqual(await js('indexedDB.databases()'),databases)

  console.log('PASS Guidance interactive goals, editing, removal, priorities, action tasks, progress and temporary preview reset')

  const resources = "document.querySelectorAll('.career-guidance-card')[4]"
  const advisor = "document.querySelectorAll('.career-guidance-card')[5]"
  await until(`${resources}.innerText.includes('2 of 2 resources')`)
  await js(`(()=>{const el=${resources}.querySelector('select');el.value='course';el.dispatchEvent(new Event('change',{bubbles:true}))})()`)
  await until(`${resources}.innerText.includes('1 of 2 resources')`)
  await js(`(()=>{const el=${resources}.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'no matching resource');el.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await until(`${resources}.innerText.includes('0 of 2 resources')`)
  await js(`${resources}.querySelector('button').click()`)
  await until(`${resources}.innerText.includes('2 of 2 resources')`)
  assert.equal(await js(`${resources}.querySelectorAll('a').length`),0)
  assert.equal(await js(`${advisor}.querySelector('button:last-of-type').disabled`),true)
  await js(`${advisor}.querySelector('button').click()`)
  await until(`${advisor}.querySelector('textarea').value==='Which skills should I develop first?'`)
  assert.equal(await js(`${advisor}.querySelector('button:last-of-type').disabled`),false)
  await js(`(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.__guidanceCopied=value}}});${advisor}.querySelector('button:last-of-type').click()})()`)
  await until(`${advisor}.innerText.includes('Question copied.')`)
  assert.equal(await js('window.__guidanceCopied'),'Which skills should I develop first?')
  await js(`(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('Denied')}}});${advisor}.querySelector('button:last-of-type').click()})()`)
  await until(`${advisor}.innerText.includes('Copy unavailable.')`)
  await js("delete navigator.clipboard;delete window.__guidanceCopied")
  assert.equal(await js(`${advisor}.querySelectorAll('a').length`),0)
  console.log('PASS Guidance resource filters, preview link isolation, suggested questions and clipboard success/failure')

  const archive = "document.querySelector('.guidance-saved')"
  const clickArchive = async label => js(`Array.from(${archive}.querySelectorAll('button')).find(b=>b.textContent===${JSON.stringify(label)}).click()`)
  await until(`${archive}.innerText.includes('Save Guidance Plan')`)
  await clickArchive('Save Guidance Plan')
  await until(`${archive}.innerText.includes('· Saved')`)
  await clickArchive('View plan')
  await until(`${archive}.innerText.includes('Archived guidance snapshot')`)
  await js(`(()=>{const el=Array.from(${archive}.querySelectorAll('label')).find(l=>l.textContent.includes('Rename plan')).querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'Renamed plan');el.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await clickArchive('Rename saved plan')
  await until(`${archive}.innerText.includes('Renamed plan')`)
  await clickArchive('Remove saved plan')
  await clickArchive('Cancel')
  await clickArchive('Remove saved plan')
  await clickArchive('Confirm removal')
  await until(`${archive}.innerText.includes('· History')`)
  await clickArchive('Close plan')
  assert.deepEqual(await js('indexedDB.databases()'),databases)
  console.log('PASS Guidance archive preview save, rename, cancel, remove and history preservation')

  await go(preview+'partial','Some guidance sections are unavailable')
  assert.deepEqual(await js("Array.from(document.querySelectorAll('.career-guidance-card .career-guidance-availability'),item=>item.textContent)"),
    ['Unavailable','No entries yet','Unavailable','Unavailable','Unavailable'])
  await go(preview+'unavailable','Personalized guidance is currently unavailable')
  assert.equal(await js(overviewAction),null)
  await go(preview+'empty','Complete a career assessment')
  assert.equal(await js(`${overviewAction}.pathname`),'/career-test/assessment')
  assert.equal(await js("document.querySelector('.career-guidance-demo').textContent"),'Development preview · synthetic guidance data')
  assert.deepEqual(await js('indexedDB.databases()'),databases)
  console.log('PASS Guidance partial, unavailable, and empty previews distinguish availability and leave assessment storage untouched')
}

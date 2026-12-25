"""Run against an empty local demo server. Requires playwright and chromium."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
    pages=[]
    errors=[]
    for i in (1,2):
        p=browser.new_page(viewport={'width':390,'height':844})
        pages.append(p)
        p.set_default_timeout(4000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('dialog',lambda d:d.accept())
        p.goto('http://127.0.0.1:8080')
        p.fill('#user','player'+str(i))
        p.fill('#pass','local-only-demo')
        p.click('#login button')
        p.wait_for_selector('.tile,.toolbar')
        if p.locator('.toolbar').count():p.click('.toolbar button:first-child');p.click('[data-a=leave]')
    a,b=pages
    def click(p,action):p.click('[data-a='+action+']')
    for i in [0,1]:
        a.wait_for_selector('.tile')
        a.screenshot(path='/tmp/lobby.png')
        a.locator('.tile').nth(i).click()
        click(a,'create')
        a.wait_for_selector('[data-a=copy]')
        code=a.evaluate('state.room.id')
        b.click('button.violet.wide');b.fill('#code',code);click(b,'join');click(b,'confirmed')
        b.wait_for_selector('[data-a=ready]')
        click(a,'ready');b.wait_for_function('state.room.ready.length===1');click(b,'ready')
        a.wait_for_function('state.room.ready.length==2')
        click(a,'start')
        a.wait_for_function("state.room.phase!='lobby'")
        p=pages[int(a.evaluate('state.room.turn')[-1])-1]
        if i:
            p.locator('[data-a=deal]').last.click()
            a.wait_for_selector('.cardsArena')
            click(a,'see')
            a.wait_for_function('state.room.hand.length===2')
            b.wait_for_function("state.room.seen.includes('player1')")
            a.screenshot(path='/tmp/table.png')
            turn=pages[int(a.evaluate('state.room.turn')[-1])-1]
            click(turn,'show')
            a.wait_for_function("state.room.phase==='result'")
        else:
            click(p,'roll')
            a.wait_for_function('state.room.last>0')
            a.screenshot(path='/tmp/board.png')
        for t in pages:
            t.click('.toolbar button:first-child');click(t,'leave');t.wait_for_selector('.tile')
    print('Browser errors',errors)
    assert not errors
    print('Two isolated mobile sessions passed')
    browser.close()

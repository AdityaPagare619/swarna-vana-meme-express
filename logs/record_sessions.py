from playwright.sync_api import sync_playwright
import os,sys
OUT=os.path.expanduser('~/workspace/swarna-vana-meme-express/logs/clips-src'); os.makedirs(OUT,exist_ok=True)
def ctx(b): return b.new_context(viewport={'width':1280,'height':720},record_video_dir=OUT,record_video_size={'width':1280,'height':720})
def board(pg):
    pg.goto('http://127.0.0.1:8932/',wait_until='domcontentloaded'); pg.wait_for_timeout(2000)
    pg.get_by_text('Skip intro').click(); pg.wait_for_timeout(2000)
    pg.mouse.wheel(0,400); pg.wait_for_timeout(1500); pg.mouse.wheel(0,-400); pg.wait_for_timeout(1200)
    pg.get_by_text('BOARD KAVERI').click(); pg.wait_for_timeout(3000)
    try: pg.get_by_text('Step in').click(timeout=2000)
    except: pass
    pg.wait_for_timeout(1000)
def walk(pg,keys):
    for k,t in keys:
        pg.keyboard.down(k); pg.wait_for_timeout(t); pg.keyboard.up(k); pg.wait_for_timeout(400)
def run(b,name,fn):
    c=ctx(b); pg=c.new_page()
    try: fn(pg); print(name,'ok',flush=True)
    except Exception as e: print(name,'ERR',str(e)[:300],flush=True)
    pg.wait_for_timeout(800); v=pg.video.path(); c.close(); os.rename(v,f'{OUT}/{name}.webm')
def s1(pg):
    board(pg); walk(pg,[('d',2200),('w',1000),('a',1800)])
    pg.get_by_role('button',name='B2',exact=True).first.click(); pg.wait_for_timeout(2800)
    try: pg.get_by_text('Step in').click(timeout=1500)
    except: pass
    walk(pg,[('d',1800),('s',900)])
    pg.keyboard.press('e'); pg.wait_for_timeout(3500)
    inp=pg.query_selector('textarea,input[type=text]')
    if inp:
        inp.click(); inp.type('Namaskara! I am Amit, teach me Kannada please',delay=55); pg.keyboard.press('Enter'); pg.wait_for_timeout(6000)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(1000); walk(pg,[('a',1500)])
    pg.click('#btn-wordpowers'); pg.wait_for_timeout(3000)
    i0=pg.locator('input').nth(0); i0.scroll_into_view_if_needed(); i0.click(); i0.type('light please',delay=110); pg.keyboard.press('Enter'); pg.wait_for_timeout(2500)
    i0.click(); i0.fill(''); i0.type('deepa',delay=160); pg.keyboard.press('Enter'); pg.wait_for_timeout(3500)
    i1=pg.locator('input').nth(1); i1.scroll_into_view_if_needed(); i1.click(); i1.type('kitaki tegi',delay=140); pg.keyboard.press('Enter'); pg.wait_for_timeout(3500)
    pg.mouse.wheel(0,-600); pg.wait_for_timeout(2500)
def s2(pg):
    board(pg); walk(pg,[('d',2000),('w',900)])
    pg.get_by_text('Adhuri Baat').first.click(); pg.wait_for_timeout(4500)
    try: pg.get_by_role('button').filter(has_text='What are they really asking').click(timeout=2000); pg.wait_for_timeout(3000)
    except: pass
    pg.get_by_role('button').filter(has_text='I hear it').click(); pg.wait_for_timeout(3500)
    pg.get_by_role('button').filter(has_text='Carry it').click(); pg.wait_for_timeout(3000)
    for chunk in ['aṇṇā kṣamisi','puṭṭa maguvige','kiṭaki pakka','svalpa jāga']:
        pg.get_by_role('button').filter(has_text=chunk).first.click(); pg.wait_for_timeout(1100)
    pg.wait_for_timeout(1500)
    pg.get_by_role('button').filter(has_text='Say it to').click(); pg.wait_for_timeout(4500)
    try: pg.get_by_role('button').filter(has_text='Hear the reply').click(timeout=2500); pg.wait_for_timeout(4500)
    except: pass
    for pat in ['Return','Tell Chinnu','Continue','Finish']:
        try:
            loc=pg.get_by_role('button').filter(has_text=pat)
            if loc.count()>0: loc.last.click(timeout=1500); pg.wait_for_timeout(3000); break
        except: pass
    pg.keyboard.press('Escape'); pg.wait_for_timeout(1200); walk(pg,[('a',1600),('d',1600)])
which=sys.argv[1] if len(sys.argv)>1 else '12'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    if '1' in which: run(b,'session1-board-chat-gate',s1)
    if '2' in which: run(b,'session2-relay-quest',s2)
    b.close()
print('done')

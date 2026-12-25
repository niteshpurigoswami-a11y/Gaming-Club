import re, os, copy, unittest
from unittest.mock import patch
from aiohttp import ClientSession,CookieJar
from aiohttp.test_utils import TestServer
import server as s
import engine as e

class AdminV8(unittest.TestCase):
    def setUp(self):
        self.env=patch.dict(os.environ,{'CLUB_DB':':memory:','DEMO':'1','DATABASE_URL':'','HOST':'127.0.0.1','ADMIN_RESET_ID':'','ADMIN_RESET_PASSWORD':''})
        self.env.start();self.addCleanup(self.env.stop)
        self.admin=patch.object(s,'ADMIN','999');self.admin.start();self.addCleanup(self.admin.stop)
        s.setup();self.addCleanup(s.con.close)
    def bot(self,cmd,sender='999'):return s.tx(s.bot,sender,cmd)
    def confirm(self):
        nonce=s.db['tg_admin_flow']['nonce']
        return self.bot('/confirm '+nonce)
    def test_add_less_active_and_duplicate(self):
        r=e.newroom('V8','player1','Teen Patti','Classic',2,2000)
        r['seats'].append('player2');s.db['rooms']['V8']=r;e.begin(s.db,r)
        # choose a real Classic hand before taking the snapshot
        e.deal(s.db,r,'Classic')
        before=copy.deepcopy(r);bal=s.db['users']['player1']['bal']
        self.bot('/list add 0')
        self.bot('/select add player1');self.bot('100')
        nonce=s.db['tg_admin_flow']['nonce'];self.confirm()
        self.assertEqual(s.db['users']['player1']['bal'],bal+10000);self.assertEqual(s.db['rooms']['V8'],before)
        with self.assertRaises(ValueError):self.bot('/confirm '+nonce)
        self.bot('/list less 0');self.bot('/select less player1');self.bot('50');self.confirm()
        self.assertEqual(s.db['users']['player1']['bal'],bal+5000)
        self.assertEqual(s.db['rooms']['V8'],before)
        with self.assertRaises(ValueError):s.tx(s.manage,'adjust',['player1','-999999999'])
        self.assertEqual(s.db['users']['player1']['bal'],bal+5000)
    def test_menu_pagination_search_authorization(self):
        for i in range(12):s.create('sample'+str(i),s.temporary_password())
        _,msg=self.bot('/list add 0');self.assertIn('20 players',msg)
        self.assertEqual(len([r for r in msg.keyboard['inline_keyboard'] if r[0]['callback_data'].startswith('/select')]),10)
        _,msg=self.bot('/page add 1');self.assertIn('page 2',msg)
        self.bot('/search less');_,msg=self.bot('sample11')
        self.assertIn('1 players',msg);self.assertIn('sample11',str(msg.keyboard))
        with self.assertRaises(ValueError):self.bot('/select add player1',sender='777')
        self.assertNotEqual(s.db['tg_admin_flow']['kind'],'amount')
    def test_request_allow_deny_and_owner_setup(self):
        _,msg=self.bot('/whoami',sender='777');self.assertIn('777',msg)
        with patch.object(s,'ADMIN',''):
            _,msg=self.bot('/start',sender='777');self.assertIn('setup pending',msg)
        self.bot('/start',sender='777')
        k=next(k for k,q in s.db['requests'].items() if q.get('tg')=='777')
        dest,creds=self.bot('/approve '+k);self.assertEqual(dest,'777')
        password=re.search(r'Temporary password (\w+)',creds)[1]
        self.assertEqual(len(password),8)
        self.assertTrue(any(c.isdigit() for c in password));self.assertTrue(any(c.isalpha() for c in password))
        self.bot('/points 100',sender='777')
        k=next(k for k,q in s.db['requests'].items() if q.get('n')==10000 and not q.get('status'))
        self.bot('/approve '+k);self.assertEqual(s.db['users']['p777']['bal'],10000)
        with self.assertRaises(ValueError):self.bot('/approve '+k)
        self.bot('/points 100',sender='777')
        k=next(k for k,q in s.db['requests'].items() if q.get('n')==10000 and not q.get('status'))
        self.bot('/reject '+k);self.assertEqual(s.db['users']['p777']['bal'],10000)
    def test_create_and_reset_confirmed(self):
        self.bot('/newmember');self.bot('newmember')
        _,creds=self.confirm();temp=re.search(r'Temporary password (\w+)',creds)[1]
        self.assertEqual(len(temp),8)
        p=s.db['users']['newmember'];self.assertTrue(p['temp'])
        self.assertEqual(p['hash'],s.password(temp,p['hash'].split(':')[0],temporary=True))
        with self.assertRaises(ValueError):s.tx(s.action,'newmember',{'a':'password','v':'short123'})
        s.tx(s.action,'newmember',{'a':'password','v':'PermanentPass123'})
        self.bot('/list reset 0');self.bot('/select reset newmember');self.confirm()
        self.assertTrue(s.db['users']['newmember']['temp'])

class LoginV8(unittest.IsolatedAsyncioTestCase):
    async def test_temporary_login_and_password_change(self):
        with patch.dict(os.environ,{'CLUB_DB':':memory:','DEMO':'1','DATABASE_URL':'','HOST':'127.0.0.1','ADMIN_RESET_ID':'','ADMIN_RESET_PASSWORD':''}):
            app=s.web.Application();app.cleanup_ctx.append(s.lifecycle)
            app.router.add_post('/login',s.login);app.router.add_get('/ws',s.socket)
            async with TestServer(app) as server:
                base=str(server.make_url('/')).rstrip('/')
                password=s.temporary_password();s.tx(s.create,'newbie',password)
                async with ClientSession(cookie_jar=CookieJar(unsafe=True),headers={'Origin':base}) as c:
                    self.assertEqual((await c.post(base+'/login',json={'u':'newbie','p':password})).status,200)
                    async with c.ws_connect(base+'/ws') as w:
                        self.assertTrue((await w.receive_json(timeout=2))['temp'])
                        await w.send_json({'a':'password','v':'PermanentPass123'})
                        self.assertFalse((await w.receive_json(timeout=2))['temp'])
                    self.assertEqual((await c.post(base+'/login',json={'u':'newbie','p':password})).status,401)
                    self.assertEqual((await c.post(base+'/login',json={'u':'newbie','p':'PermanentPass123'})).status,200)

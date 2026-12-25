import asyncio, os, unittest
from unittest.mock import patch
from aiohttp import ClientSession, CookieJar, WSMsgType, WSServerHandshakeError
from aiohttp.test_utils import TestServer
import server as s

class Logout(unittest.IsolatedAsyncioTestCase):
    async def test_logout_and_relogin(self):
        with patch.dict(os.environ,{'CLUB_DB':':memory:','DEMO':'1','DATABASE_URL':'','HOST':'127.0.0.1','ADMIN_RESET_ID':'','ADMIN_RESET_PASSWORD':''}):
            app=s.web.Application()
            app.cleanup_ctx.append(s.lifecycle)
            app.router.add_post('/login',s.login)
            app.router.add_post('/logout',s.logout)
            app.router.add_get('/session',s.session_status)
            app.router.add_get('/ws',s.socket)
            async with TestServer(app) as server:
                url=str(server.make_url('/')).rstrip('/')
                async with ClientSession(cookie_jar=CookieJar(unsafe=True),headers={'Origin':url}) as c:
                    async with c.post(url+'/login',json={'u':'admin','p':'local-only-demo'}) as res:self.assertEqual(res.status,200)
                    old_cookie=c.cookie_jar.filter_cookies(server.make_url('/'))['club'].value
                    w=await c.ws_connect(url+'/ws')
                    await w.receive_json(timeout=2)
                    self.assertEqual((await c.get(url+'/session')).status,200)
                    async with c.post(url+'/logout',headers={'Origin':'https://other.example'}) as res:self.assertEqual(res.status,403)
                    pending=asyncio.create_task(c.post(url+'/logout'))
                    msg=await w.receive(timeout=3)
                    self.assertEqual(msg.type,WSMsgType.CLOSE);self.assertEqual(msg.data,4001)
                    async with await pending as res:
                        self.assertEqual(res.status,200)
                        self.assertEqual(res.cookies['club']['max-age'],'0')
                    self.assertEqual(s.db['users']['admin']['session'],'')
                    self.assertEqual((await c.get(url+'/session')).status,401)
                    with self.assertRaises(WSServerHandshakeError):await c.ws_connect(url+'/ws')
                    self.assertEqual((await c.post(url+'/logout')).status,200)
                    self.assertEqual((await c.post(url+'/login',json={'u':'admin','p':'local-only-demo'})).status,200)
                    async with ClientSession(cookie_jar=CookieJar(unsafe=True),headers={'Origin':url},cookies={'club':old_cookie}) as stale:
                        self.assertEqual((await stale.post(url+'/logout')).status,200)
                    self.assertEqual((await c.get(url+'/session')).status,200)
                    w2=await c.ws_connect(url+'/ws')
                    await w2.receive_json(timeout=2)
                    await w2.send_json({'a':'logout'})
                    msg=await w2.receive(timeout=3)
                    self.assertEqual(msg.type,WSMsgType.CLOSE);self.assertEqual(msg.data,4001)
                    self.assertEqual((await c.get(url+'/session')).status,401)
                    await w2.close()

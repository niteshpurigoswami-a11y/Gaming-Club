import os
import unittest as ut
from unittest.mock import patch
from engine import *
import server as s
from aiohttp.test_utils import TestServer
from aiohttp import ClientSession, CookieJar

def fixture(n=4,mode='Classic',teen=False):
    p=list('abcdefgh')[:n]
    db=dict(users={u:dict(bal=10**8) for u in p},ledger=[],matches=[],commission=0)
    r=newroom('AB','a','Teen Patti' if teen else 'Ludo',mode,n,2000 if teen else 10000)
    r['seats']=p
    begin(db,r)
    if teen:deal(db,r,mode)
    return db,r

class DiceFlow(ut.TestCase):
    def setup_board(self,positions,d,mode='Classic'):
        db,r=fixture(4,mode)
        r.update(turn='a')
        r['pieces']['a']=positions
        with patch('engine.verify_roll',return_value=d):room_action(db,r,'a','roll')
        self.assertEqual(r['seatDice'],{'a':d})
        self.assertEqual(len(r['proof']),1)
        return db,r
    def test_only_open_pawn(self):
        db,r=self.setup_board([4,-1,-1,-1],3)
        self.assertEqual((r['pieces']['a'][0],r['turn'],r['dice']),(7,'b',0))
        with self.assertRaises(ValueError):room_action(db,r,'a','move',0)
    def test_no_move(self):
        db,r=self.setup_board([-1]*4,5)
        self.assertEqual((r['pieces']['a'],r['turn']),([-1]*4,'b'))
    def test_first_six_releases(self):
        db,r=self.setup_board([-1]*4,6)
        self.assertEqual((r['pieces']['a'],r['turn']),([0,-1,-1,-1],'a'))
    def test_six_with_choice(self):
        db,r=self.setup_board([3,-1,-1,-1],6)
        self.assertEqual(legal(r),[0,1,2,3])
        room_action(db,r,'a','move',1)
        self.assertEqual(r['pieces']['a'],[3,0,-1,-1])
    def test_manual_tap(self):
        db,r=self.setup_board([2,8,-1,-1],4)
        with self.assertRaises(ValueError):room_action(db,r,'b','move',0)
        with self.assertRaises(ValueError):room_action(db,r,'a','roll')
        room_action(db,r,'a','move',1)
        self.assertEqual(r['pieces']['a'],[2,12,-1,-1])
    def test_only_one_fits(self):
        db,r=self.setup_board([55,12,56,-1],3)
        self.assertEqual(r['pieces']['a'],[55,15,56,-1])
    def test_team_auto(self):
        db,r=fixture(4,'Team Up')
        r['turn']='a'
        r['pieces']['a']=[56]*4
        r['pieces']['c']=[2,56,56,56]
        with patch('engine.verify_roll',return_value=2):room_action(db,r,'a','roll')
        self.assertEqual(r['pieces']['c'][0],4)
        self.assertEqual(r['seatDice'],{'a':2})
    def test_auto_win_settled_once(self):
        db,r=fixture(2)
        r['turn']='a'
        r['pieces']['a']=[55,56,56,56]
        with patch('engine.verify_roll',return_value=1):room_action(db,r,'a','roll')
        self.assertEqual(r['phase'],'result')
        self.assertEqual(len(db['matches']),1)
        self.assertEqual(r['result']['winners'],['a'])
    def test_auto_capture(self):
        db,r=fixture(2)
        r['turn']='a'
        r['pieces']['a']=[25,-1,-1,-1]
        r['pieces']['b']=[2,-1,-1,-1]
        with patch('engine.verify_roll',return_value=3):room_action(db,r,'a','roll')
        self.assertEqual((r['pieces']['b'][0],r['turn']),(-1,'a'))

class Rules(ut.TestCase):
    def test_three_blinds_after_auto_pack(self):
        db,r=fixture(4,'Classic',True)
        r['turn']='a'
        db['users']['b']['bal']=0
        r['blind']['c']=3
        cards_action(db,r,'a','call')
        self.assertNotIn('b',r['active'])
        self.assertEqual(r['turn'],'c')
        self.assertIn('c',r['seen'])
        self.assertEqual(due(r,'c'),2*r['fee'])
    def test_250_boot_cap_all_modes(self):
        for mode in VARIANTS:
            db,r=fixture(8,mode,True)
            for _ in range(250):
                if r['phase']=='result':break
                cards_action(db,r,r['turn'],'call')
            self.assertEqual(r['result']['reason'],'Auto show')
            self.assertEqual(r['pot'],250*r['fee'])
            self.assertEqual(len(r['reveal']),8)
            self.assertEqual(sum(p['bal'] for p in db['users'].values())+db['commission'],8*10**8)
    def test_team_moves_both_turns(self):
        db,r=fixture(4,'Team Up')
        r['turn']='a'
        r['pieces']['a']=[56]*4
        r['pieces']['c']=[1,-1,-1,-1]
        for u in 'abc':
            self.assertEqual(controller(r),u)
            if u=='b':next_ludo(r);continue
            r['dice']=1
            room_action(db,r,u,'move',0)
        self.assertEqual(r['pieces']['c'][0],3)
    def test_out_of_turn(self):
        db,r=fixture()
        r['turn']='b'
        with self.assertRaises(ValueError):room_action(db,r,'a','roll')
        self.assertEqual(r['proof'],[])
    def test_winner_chooses_next(self):
        db,r=fixture(3,'Classic',True)
        cards_action(db,r,'b','pack')
        cards_action(db,r,'c','pack')
        start_next(db,r)
        self.assertEqual((r['phase'],r['turn']),('pick','a'))
        with self.assertRaises(ValueError):room_action(db,r,'c','deal','AK47')
        room_action(db,r,'a','deal','AK47')
        self.assertEqual(r['mode'],'AK47')
        self.assertEqual(view(r,'a')['hand'],[])

    def test_ludo_random_full_matches(self):
        for mode in MODES:
            for n in ([4] if mode=='Team Up' else [2,3,4]):
                db,r=fixture(n,mode)
                for i in range(10000):
                    if r['phase']=='result':break
                    roll(r)
                    if r['dice']:move(db,r,rng.choice(legal(r)))
                self.assertEqual(r['phase'],'result')
                self.assertEqual(db['commission'],n*500)
                self.assertEqual(sum(u['bal'] for u in db['users'].values())+db['commission'],n*10**8)
    def test_two_exit(self):
        db,r=fixture()
        for x in 'ab':room_action(db,r,x,'leave')
        r['finished']=['c'];lfinish(db,r)
        self.assertEqual(r['result']['awards'],dict(c=22000,d=11000))
        self.assertEqual(db['commission'],7000)
    def test_three_exit(self):
        db,r=fixture()
        for x in 'abc':room_action(db,r,x,'leave')
        self.assertEqual(db['commission'],18000)
    def test_team(self):
        db,r=fixture(4,'Team Up')
        r['turn']='a';r['pieces']['a']=[56]*4
        self.assertEqual(owner(r),'c')
        room_action(db,r,'a','leave')
        self.assertEqual(controller(r),'c')
        room_action(db,r,'c','leave')
        self.assertEqual(r['result']['awards'],{'b':18000,'d':18000})
    def test_no_friendly_fire(self):
        db,r=fixture(4,'Team Up')
        r.update(turn='a',dice=1)
        r['pieces']['a'][0]=27;r['pieces']['c'][0]=2
        move(db,r,0)
        self.assertEqual(r['pieces']['c'][0],2)
    def test_six(self):
        db,r=fixture()
        with patch('engine.verify_roll',lambda seed,n:n):
            u=r['turn']
            for _ in range(2):
                roll(r);self.assertEqual(r['last'],6);move(db,r,0)
            before=r['pieces'][u][:]
            roll(r)
            self.assertEqual(r['last'],6)
            self.assertNotEqual(r['turn'],u)
            self.assertEqual(r['dice'],0)
            self.assertEqual(before,r['pieces'][u])
    def test_only_two_ludo_modes(self):
        self.assertEqual(MODES,['Classic','Team Up'])
        for m in ('Quick','One Token'):
            with self.assertRaises(ValueError):newroom('ROOM','a','Ludo',m,2,5000)
    def test_old_room_migration(self):
        import tempfile
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ,{'CLUB_DB':folder+'/old.db','DATABASE_URL':'','DEMO':'1','HOST':'127.0.0.1'}),patch.object(s,'TOKEN',''):
            s.setup()
            r=newroom('OLD','player1','Ludo','Classic',2,5000)
            r['seats'].append('player2')
            s.db['rooms']['OLD']=r
            begin(s.db,r)
            r['mode']='Quick'
            old=s.db['users']['player1']['hash']
            s.save();s.con.close()
            s.setup()
            self.assertNotIn('OLD',s.db['rooms'])
            self.assertEqual(s.db['users']['player1']['bal'],1000000)
            self.assertEqual(s.db['users']['player1']['hash'],old)
            self.assertEqual(len(s.db['matches']),1)
            s.con.close()
    def test_classic_percentages(self):
        for n,expected in [(2,[19000,0]),(3,[18000,10500,0]),(4,[22000,11000,5000,0])]:
            db,r=fixture(n)
            r['finished']=r['players'][:-1]
            lfinish(db,r)
            self.assertEqual(list(r['result']['awards'].values()),expected)
            self.assertEqual(db['commission'],n*500)
    def test_rank(self):
        self.assertGreater(rank(['A♠','2♥','3♠']),rank(['K♠','Q♥','J♠']))
        self.assertGreater(score(['2♠','3♥','5♦'],'Muflis'),score(['A♠','A♥','A♦'],'Muflis'))
        for hand,mode,v in [(['K♠','Q♠'],'2 Card',5),(['2♠','2♦'],'2 Card',6),(['A♠','K♥','4♦'],'AK47',6),(['J♥','J♦','A♦'],'High Joker',6),(['2♥','J♦','J♣'],'Low Joker',6)]:
            self.assertEqual(score(hand,mode)[0],v)
    def test_variants(self):
        for name in VARIANTS:
            db,r=fixture(8,name,True)
            cards=sum(r['cards'].values(),[])
            self.assertEqual(len(cards),len(set(cards)))
            for u in r['players']:
                self.assertFalse(view(r,u)['hand'])
                self.assertNotIn('cards',view(r,u))
            for i in range(300):
                if r['phase']=='result':break
                cards_action(db,r,r['turn'],'call')
            self.assertEqual(r['pot'],500000)
            self.assertEqual(db['commission'],25000)
    def test_side(self):
        db,r=fixture(6,teen=True)
        r.update(turn='f',active=list('abcf'),seen=['c','f'])
        self.assertEqual(side(r),'c')
        r['cards']['f']=['A♠','K♠','Q♠'];r['cards']['c']=['A♥','K♥','Q♥']
        cards_action(db,r,'f','side')
        self.assertNotIn('f',r['active'])
        self.assertEqual(view(r,'c')['reveal'],{})
        self.assertEqual(r['turn'],'a')
    def test_side_show_private_for_every_seat(self):
        db,r=fixture(6,teen=True)
        r.update(turn='f',active=list('abcf'),seen=['c','f'])
        r['cards']['f']=['A♠','K♠','Q♠']
        r['cards']['c']=['A♥','K♥','Q♥']
        room_action(db,r,'f','side')
        for u in r['players']+['observer']:
            public=view(r,u)
            self.assertEqual(public['reveal'],{})
            self.assertNotIn('cards',public)
            self.assertNotIn('openSalts',public)
            self.assertEqual(public['hand'],r['cards'][u] if u in ('c','f') else [])
    def test_normal_show_all_dealt_cards_public(self):
        for mode in VARIANTS:
            db,r=fixture(4,mode,True)
            r['turn']='a'
            room_action(db,r,'b','pack')
            room_action(db,r,'d','pack')
            room_action(db,r,'a','show')
            self.assertEqual(r['result']['reason'],'Show')
            for u in r['players']+['observer']:
                snapshot=view(r,u)
                self.assertEqual(snapshot['reveal'],r['cards'])
                self.assertEqual(set(snapshot['openSalts']),set(r['players']))
    def test_all_in_reveals_packed_hands(self):
        db,r=fixture(4,teen=True)
        r['turn']='a'
        for u in 'bc':room_action(db,r,u,'pack')
        room_action(db,r,'a','all',100)
        room_action(db,r,'d','accept')
        self.assertEqual(r['result']['reason'],'All in')
        self.assertEqual(view(r,'b')['reveal'],r['cards'])
    def test_auto_show_reveals_packed_hands(self):
        db,r=fixture(4,teen=True)
        room_action(db,r,'d','pack')
        while r['phase']=='play':
            room_action(db,r,r['turn'],'call')
        self.assertEqual(r['result']['reason'],'Auto show')
        self.assertEqual(view(r,'d')['reveal'],r['cards'])
    def test_pack_win_hides_winner_in_all_modes(self):
        for mode in VARIANTS:
            db,r=fixture(4,mode,True)
            r['turn']='a'
            room_action(db,r,'a','see')
            room_action(db,r,'a','call')
            for u in 'bcd':room_action(db,r,u,'pack')
            self.assertEqual(r['result']['reason'],'Last standing')
            self.assertEqual(r['result']['winners'],['a'])
            opened={u:r['cards'][u] for u in 'bcd'}
            for u in r['players']+['observer']:
                snapshot=view(r,u)
                self.assertEqual(snapshot['reveal'],opened)
                self.assertNotIn('a',snapshot['openSalts'])
                self.assertNotIn('cards',snapshot)
                self.assertNotIn('hand',snapshot)
            with self.assertRaises(ValueError):
                room_action(db,r,'a','reveal')
            self.assertEqual(r['reveal'],opened)
            start_next(db,r)
            self.assertEqual(view(r,'a')['reveal'],{})
    def test_cancel_does_not_reveal(self):
        db,r=fixture(4,teen=True)
        cancel(db,r,server=True)
        self.assertEqual(view(r,'a')['reveal'],{})
        self.assertEqual(view(r,'a')['openSalts'],{})
    def test_all_in(self):
        db,r=fixture(2,teen=True)
        r.update(turn='a',cards={'a':['2♥','2♠','2♣'],'b':['A♥','A♠','A♣']})
        with self.assertRaises(ValueError):cards_action(db,r,'a','all',3000)
        cards_action(db,r,'a','all',100);cards_action(db,r,'b','accept')
        self.assertEqual(r['result']['awards'],{'b':21600})
    def test_tie(self):
        for kind in ['Show','Auto show','All in']:
            db,r=fixture(2,teen=True)
            r.update(cards={'a':['2♥','3♠','4♣'],'b':['2♦','3♥','4♠']})
            showdown(db,r,kind,'a')
            self.assertEqual(r['result']['winners'],['b'] if kind=='Show' else ['a','b'])
    def test_reconnect(self):
        db,r=fixture(2,teen=True)
        t=r['turn'];now=time()
        tick(db,r,set(r['players'])-{t},now)
        self.assertGreaterEqual(r['deadline'],now+60)
        tick(db,r,set(r['players'])-{t},now+61)
        self.assertEqual(r['phase'],'result')
    def test_refund(self):
        db,r=fixture()
        tick(db,r,set(),time());tick(db,r,set(),time()+61)
        self.assertEqual(db['commission'],2000)
    def test_autoplay(self):
        db,r=fixture()
        for i in range(8):
            r.update(turn='a',deadline=1)
            tick(db,r,set('abcd'),time())
        self.assertIn('a',r['exit'])
    def test_proof(self):
        db,r=fixture()
        visible=view(r,'a')
        self.assertNotIn('secret',visible)
        roll(r)
        u,n,d,h,seed=r['proof'][0]
        self.assertEqual(digest(seed),visible['commit'])
        self.assertEqual(verify_roll(seed,n),d)
        db,r=fixture(4,teen=True)
        self.assertNotIn('salts',view(r,'a'))
        cards_action(db,r,'a','see')
        z=view(r,'a')
        self.assertEqual(digest(z['salt']+','.join(z['hand'])),z['commitments']['a'])
    def test_block(self):
        db,r=fixture()
        r.update(turn='a',dice=4)
        r['pieces']['a'][0]=14
        r['pieces']['b']=[3,3,-1,-1]
        self.assertNotIn(0,legal(r))
    def test_vote(self):
        db,r=fixture(3,teen=True)
        room_action(db,r,'a','boot',50)
        for u in 'bc':room_action(db,r,u,'yes')
        self.assertEqual(r['fee'],2000)
        showdown(db,r,'Auto show')
        start_next(db,r)
        self.assertEqual(r['fee'],5000)
    def test_bot(self):
        s.db=dict(requests={},users={},ledger=[],audit=[])
        with patch.object(s,'ADMIN','100'):
            dest,text=s.bot('222','/start')
            self.assertEqual(dest,'100')
            k=next(iter(s.db['requests']))
            s.bot('100','/approve '+k)
            self.assertTrue(s.db['users']['p222']['temp'])
            s.bot('222','/points 100')
            k=list(s.db['requests'])[-1]
            s.bot('100','/approve '+k+' 150')
            self.assertEqual(s.db['users']['p222']['bal'],15000)
    def test_approval(self):
        s.db=dict(requests={},users={'u':dict(bal=0,tg='')},ledger=[])
        k=s.request_points('u',10000);s.approve(k)
        with self.assertRaises(ValueError):s.approve(k)
        self.assertEqual(s.db['users']['u']['bal'],10000)

class Avatar(ut.TestCase):
    def test_choices(self):
        with patch.object(s,'db',dict(users={'a':dict(temp=False)},rooms={})):
            for v in range(9):
                s.action('a',dict(a='avatar',v=v))
                self.assertEqual(s.db['users']['a']['avatar'],v)
            for v in (-1,9,False,1.5,'2',None):
                with self.assertRaises(ValueError):s.action('a',dict(a='avatar',v=v))
            self.assertEqual(s.db['users']['a']['avatar'],8)
    def test_private_view(self):
        for mode in VARIANTS:
            db,r=fixture(8,mode,True)
            r['seen']=['b']
            for u in r['players']:
                z=view(r,u)
                self.assertFalse(set(z)&{'secret','cards','salts'})
                self.assertEqual(z['hand'],r['cards'][u] if u=='b' else [])
                self.assertEqual('salt' in z,u=='b')

class Web(ut.IsolatedAsyncioTestCase):
    async def test_eight_player_table(self):
        await self.exercise_club(8)
    async def test_live(self):
        await self.exercise_club(4)
    async def exercise_club(self,number):
        with patch.dict(os.environ,{'CLUB_DB':':memory:','DEMO':'1','DATABASE_URL':'','BOT_TOKEN':'','ADMIN_TELEGRAM_ID':'','HOST':'127.0.0.1','PORT':'8080'}):
            app=s.web.Application()
            app.cleanup_ctx.append(s.lifecycle)
            app.router.add_post('/login',s.login);app.router.add_get('/ws',s.socket)
            async with TestServer(app) as server:
                origin=str(server.make_url('/')).rstrip('/')
                sessions=[];ws=[]
                try:
                    for i in range(1,number+1):
                        c=ClientSession(cookie_jar=CookieJar(unsafe=True),headers={'Origin':origin});sessions.append(c)
                        res=await c.post(origin+'/login',json={'u':'player'+str(i),'p':'local-only-demo'})
                        self.assertEqual(res.status,200)
                        ws.append(await c.ws_connect(origin+'/ws'))
                    for i,w in enumerate(ws):
                        for _ in range(number-i):await w.receive_json(timeout=2)
                    async def send(i,a,v=None):
                        u='player'+str(i+1);r=s.room(u) or {}
                        await ws[i].send_json(dict(a=a,v=v,fee=10000,id=r.get('id'),rev=r.get('rev')))
                        for j,w in enumerate(ws):
                            d=await w.receive_json(timeout=3)
                            self.assertNotIn('error',d)
                            self.assertEqual(d['me'],'player'+str(j+1))
                            if d['room']:self.assertNotIn('cards',d['room'])
                        return s.room(u)
                    await send(0,'avatar',8)
                    self.assertEqual(s.db['users']['player1']['avatar'],8)
                    if number==8:
                        r=await send(0,'create',['Teen Patti','Classic',8,100])
                        for i in range(1,8):await send(i,'join',r['id'])
                        for i in range(8):await send(i,'ready')
                        await send(0,'start')
                        idx=lambda:int(r['turn'][-1])-1
                        await send(idx(),'deal','AK47')
                        for i in range(8):await send(i,'see')
                        await send(idx(),'side')
                        self.assertEqual(len(r['active']),7)
                        for i in range(5):await send(idx(),'pack')
                        await send(idx(),'all',50)
                        other=next(x for x in r['active'] if x!=r['turn'])
                        await send(int(other[-1])-1,'accept')
                        self.assertEqual(r['result']['reason'],'All in')
                        self.assertEqual(r['result']['admin'],r['pot']//10)
                        return
                    for game in ['Ludo','Teen Patti']:
                        r=await send(0,'create',[game,'Classic',4,100])
                        for i in range(1,4):await send(i,'join',r['id'])
                        for i in range(4):await send(i,'ready')
                        await send(0,'start')
                        idx=lambda:int(r['turn'][-1])-1
                        if game=='Ludo':
                            await send(idx(),'roll')
                            for i in range(4):await send(i,'leave')
                        else:
                            await send(idx(),'deal','2 Card')
                            await send(idx(),'see')
                            for i in range(2):await send(idx(),'pack')
                            await send(idx(),'show')
                            self.assertEqual(r['phase'],'result')
                    self.assertEqual(len(s.db['matches']),2)
                finally:
                    for w in ws:await w.close()
                    for c in sessions:await c.close()

if __name__=='__main__':ut.main()


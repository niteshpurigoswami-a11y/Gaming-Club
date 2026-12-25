import os, tempfile, unittest, copy
from unittest.mock import patch
import server as s

class AdminRecovery(unittest.TestCase):
    def test_existing_db_recovery_and_no_replay(self):
        with tempfile.TemporaryDirectory() as d, patch.dict(os.environ,{
            'DATABASE_URL':'','DEMO':'','CLUB_DB':d+'/club.db',
            'ADMIN_PASSWORD':'OriginalPassword_58',
            'ADMIN_RESET_ID':'','ADMIN_RESET_PASSWORD':''},clear=False):
            s.setup()
            s.create('member','MemberPassword_58',temp=False,bal=123400)
            s.db['users']['admin'].update(session='oldhash',expiry=99999999999,temp=False)
            s.save()
            original=copy.deepcopy(s.db)
            s.con.close()
            os.environ.update(ADMIN_RESET_ID='recovery01',ADMIN_RESET_PASSWORD='NewTempPass_2026')
            s.setup()
            p=s.db['users']['admin']
            self.assertEqual(p['hash'],s.password('NewTempPass_2026',p['hash'].split(':')[0]))
            self.assertTrue(p['temp'])
            self.assertEqual((p['session'],p['expiry']),('',0))
            for k in ('ledger','matches','commission','requests','rooms'):
                self.assertEqual(s.db[k],original[k],k)
            self.assertEqual(s.db['users']['member'],original['users']['member'])
            s.action('admin',dict(a='password',v='PersonalNewPass_58'))
            s.save();new_hash=p['hash'];s.con.close()
            s.setup()
            self.assertEqual(s.db['users']['admin']['hash'],new_hash)
            self.assertFalse(s.db['users']['admin']['temp'])
            self.assertEqual(s.db['admin_recovery_ids'],['recovery01'])
            s.con.close()
            os.environ.update(ADMIN_RESET_ID='',ADMIN_RESET_PASSWORD='')
            s.setup()
            self.assertEqual(s.db['users']['admin']['hash'],new_hash)
            s.con.close()

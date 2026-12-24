"""Check exported receipts. Optionally compare with a receipt saved before the roll."""
import sys,json
from engine import digest,verify_roll,require
def verify(data,prior=None):
    rolls=data.get('rolls',[])
    if prior:
        require((prior['id'],prior['round'])==(data['id'],data['round']))
        if prior.get('next'):
            pos=len(prior['rolls'])
            require(rolls[:pos]==prior['rolls'] and len(rolls)>pos and rolls[pos][3]==prior['next'])
        else:require(prior['hands']==data['hands'])
    for u,n,d,h,seed in rolls:
        require(n in (5,6) and digest(seed)==h and verify_roll(seed,n)==d)
    for u,hand in data['open'].items():
        require(digest(data['salts'][u]+','.join(hand))==data['hands'][u])
    print(len(rolls),'rolls and',len(data['open']),'visible hands verified')
if __name__=='__main__':
    verify(*(json.load(open(path,encoding='utf8')) for path in sys.argv[1:]))

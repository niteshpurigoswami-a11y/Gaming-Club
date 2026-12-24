"""Sampling sanity checks. These cannot prove fairness."""
from engine import DECK,verify_roll,rng,token_hex
from collections import Counter
faces=Counter()
previous=0
restricted=Counter()
for _ in range(1000000):
    n=5 if previous==2 else 6
    result=verify_roll(token_hex(32),n)
    (restricted if n==5 else faces)[result]+=1
    previous=previous+1 if result==6 else 0
    assert previous<3
print('Standard',sorted(faces.items()),'after two sixes',sorted(restricted.items()))
for c,n in [(faces,6),(restricted,5)]:
    assert len(c)==n
    assert all(abs(x-sum(c.values())/n)<8*(sum(c.values())/n)**0.5 for x in c.values())
starts=Counter()
for _ in range(100000):
    d=DECK[:]
    rng.shuffle(d)
    assert len(set(d))==len(d)==52
    starts[d[0]]+=1
assert len(starts)==52
print('100,000 shuffles. Distinct first cards',len(starts),'min/max occurrences',min(starts.values()),max(starts.values()))

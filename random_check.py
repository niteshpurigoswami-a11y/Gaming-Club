"""Sampling sanity checks. These cannot prove fairness."""
from engine import DECK,verify_roll,rng,token_hex
from collections import Counter
faces=Counter()
for _ in range(1000000):
    faces[verify_roll(token_hex(32),6)]+=1
print('All rolls',sorted(faces.items()))
assert len(faces)==6
assert all(abs(x-1000000/6)<8*(1000000/6)**0.5 for x in faces.values())
starts=Counter()
for _ in range(100000):
    d=DECK[:]
    rng.shuffle(d)
    assert len(set(d))==len(d)==52
    starts[d[0]]+=1
assert len(starts)==52
print('100,000 shuffles. Distinct first cards',len(starts),'min/max occurrences',min(starts.values()),max(starts.values()))

from z3 import Real, Solver, sat

bar = Real("bar_power")
cross = Real("cross_power")
loss = Real("loss")
solver = Solver()
solver.add(bar >= 0, cross >= 0, loss >= 0)
solver.add(bar + cross + loss == 1)
solver.add(bar == 0.5, cross == 0.5, loss == 0)
assert solver.check() == sat

solver.push()
solver.add(bar + cross + loss > 1)
assert solver.check() != sat
solver.pop()
print("Z3 optical power constraints: PASS")

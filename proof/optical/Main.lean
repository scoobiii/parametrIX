import Std

theorem power_split_conserves (bar cross : Nat) :
    bar + cross = cross + bar := by
  omega

theorem nonnegative_power (bar cross : Nat) :
    0 ≤ bar ∧ 0 ≤ cross := by
  omega

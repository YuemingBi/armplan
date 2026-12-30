"""Plan a UR5e joint motion between two named configurations."""

from pathlib import Path

import numpy as np

import armplan as ap


def main():
    config = Path(__file__).resolve().parents[1] / "robots" / "ur5e" / "planning.yaml"
    robot = ap.load_robot(config)
    arm = robot.group("arm")

    # The planner takes a full robot state and a goal for the selected group.
    start = arm.state_with_preset(robot.neutral_state, "home")
    target = arm.state_with_preset(start, "target")
    goal = arm.joints_from_state(target)
    result = arm.plan_joint(start, goal)
    if not result.success:
        raise RuntimeError(f"Joint planning failed: {result.status} {result.message}")

    trajectory = result.trajectory
    samples = trajectory.sample(period=0.01)
    np.testing.assert_allclose(samples.positions[-1], goal, rtol=0, atol=1e-8)
    print(f"UR5e | {arm.dof} joints | home -> target")
    print(f"Planning time: {result.elapsed * 1000:.2f} ms")
    print(f"Trajectory duration: {trajectory.duration:.3f} s")
    print(f"Samples at 100 Hz: {len(samples.time)}")
    print("Final joint positions (rad):", np.round(samples.positions[-1], 4))


if __name__ == "__main__":
    main()

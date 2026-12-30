"""Evaluate a trajectory at one instant and sample it at 100 Hz."""

from pathlib import Path

import numpy as np

import armplan as ap


def main():
    config = Path(__file__).resolve().parents[1] / "robots" / "ur5e" / "planning.yaml"
    robot = ap.load_robot(config)
    arm = robot.group("arm")
    home = arm.state_with_preset(robot.neutral_state, "home")
    target = arm.state_with_preset(home, "target")
    goal = arm.joints_from_state(target)
    plan = arm.plan_joint(home, goal)
    if not plan.success:
        raise RuntimeError(f"Joint planning failed: {plan.status} {plan.message}")

    trajectory = plan.trajectory
    middle = trajectory.evaluate(trajectory.duration / 2)
    samples = trajectory.sample(period=0.01)
    peak_speeds = np.max(np.abs(samples.velocities), axis=0)
    print(f"Duration: {trajectory.duration:.4f} s, samples: {len(samples.time)}")
    print("Midpoint positions (rad):", np.round(middle.position, 4))
    print("Sampled peak speeds (rad/s):", np.round(peak_speeds, 4))

    # The final interval can be shorter than 10 ms to include the exact endpoint.
    np.testing.assert_allclose(samples.time[-1], trajectory.duration, rtol=0, atol=1e-12)
    np.testing.assert_allclose(samples.positions[-1], goal, atol=1e-8)


if __name__ == "__main__":
    main()

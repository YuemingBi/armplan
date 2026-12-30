"""Compare three ways to reach the same nearby tool pose."""

from pathlib import Path

import numpy as np

import armplan as ap


def main():
    config = Path(__file__).resolve().parents[1] / "robots" / "ur5e" / "planning.yaml"
    robot = ap.load_robot(config)
    arm = robot.group("arm")
    home = arm.state_with_preset(robot.neutral_state, "home")
    target = arm.state_with_preset(home, "target")

    # Use a short move so the entire Cartesian line is within reach.
    q = arm.joints_from_state(home)
    goal = q + 0.15 * (arm.joints_from_state(target) - q)
    pose = arm.fk(goal)
    options = ap.MotionOptions(planning=ap.PlanOptions(timeout=2.0, ik_timeout=0.1))
    plans = {
        "Joint": arm.plan_joint(home, goal, options),
        "Pose": arm.plan_pose(home, pose, options),
        "Line": arm.plan_line(home, pose, options),
    }

    for name, plan in plans.items():
        if not plan.success:
            raise RuntimeError(f"{name} planning failed: {plan.status} {plan.message}")
        end = arm.fk(arm.joints_from_state(plan.final_state))
        error = np.linalg.norm(end.as_xyz_rpy()[:3] - pose.as_xyz_rpy()[:3])
        print(
            f"{name:5}  duration {plan.trajectory.duration:.3f} s  "
            f"TCP position error {error * 1000:.3f} mm"
        )
        assert error <= options.planning.position_tolerance


if __name__ == "__main__":
    main()

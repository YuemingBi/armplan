"""Recover a known tool pose with inverse kinematics."""

from pathlib import Path

import numpy as np

import armplan as ap


def main():
    config = Path(__file__).resolve().parents[1] / "robots" / "ur5e" / "planning.yaml"
    robot = ap.load_robot(config)
    arm = robot.group("arm")
    home = arm.state_with_preset(robot.neutral_state, "home")
    q = arm.joints_from_state(home)

    # Compute the pose at home, then solve for it from a nearby joint vector.
    target = arm.fk(q)
    seed = q.copy()
    seed[0] += 0.1  # radians
    options = ap.IKOptions(timeout=0.2)
    result = arm.ik(seed, target, options, state=home)
    if not result.success:
        raise RuntimeError(f"Inverse kinematics failed: {result.status}")

    # Different joint configurations may produce the same tool pose.
    solution = result.solutions[0]
    print("TCP position (m):", np.round(target.as_xyz_rpy()[:3], 4))
    print("IK solution (rad):", np.round(solution.joints, 4))
    print(f"Position error: {solution.position_error * 1000:.4f} mm")
    print(f"Rotation error: {np.degrees(solution.rotation_error):.4f} deg")
    assert solution.position_error <= options.position_tolerance
    assert solution.rotation_error <= options.rotation_tolerance


if __name__ == "__main__":
    main()

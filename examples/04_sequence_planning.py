"""Stop at the inspection pose, then return to the starting configuration."""

from pathlib import Path

import numpy as np

import armplan as ap


def main():
    config = Path(__file__).resolve().parents[1] / "robots" / "ur5e" / "planning.yaml"
    robot = ap.load_robot(config)
    arm = robot.group("arm")
    home = arm.state_with_preset(robot.neutral_state, "home")
    target = arm.state_with_preset(home, "target")

    stages = [
        ap.Stage.joint(arm.joints_from_state(target), stop_name="inspect"),
        ap.Stage.joint(arm.joints_from_state(home)),
    ]
    result = arm.plan_sequence(home, stages)
    if not result.success:
        raise RuntimeError(f"Stage {result.failed_stage} failed: {result.message}")

    # The named stop divides the complete trajectory into two motion blocks.
    outbound, inbound = result.blocks
    stop = result.trajectory.evaluate(outbound.end_time)
    print(f"Stop at {outbound.stop_name}: {stop.time:.3f} s")
    print(f"Return duration: {inbound.trajectory.duration:.3f} s")
    print(f"Total duration: {result.trajectory.duration:.3f} s")
    np.testing.assert_allclose(stop.velocity, 0.0, atol=1e-8)
    np.testing.assert_allclose(stop.acceleration, 0.0, atol=1e-8)
    np.testing.assert_allclose(result.final_state, home, atol=1e-8)


if __name__ == "__main__":
    main()

"""Check the same robot state with and without a box at the tool."""

from pathlib import Path

import armplan as ap


def main():
    config = Path(__file__).resolve().parents[1] / "robots" / "ur5e" / "planning.yaml"
    robot = ap.load_robot(config)
    arm = robot.group("arm")
    home = arm.state_with_preset(robot.neutral_state, "home")

    clear = robot.collision.check(home)
    print(f"Empty scene: {clear.status.name}")
    assert clear.valid, "The UR5e must be collision-free at home."

    # Scene objects use the robot root frame. Center a 60 mm cube on the tool.
    tool = robot.get_link_transform(home, arm.tip_link)
    box = ap.Object.box("obstacle", [0.06, 0.06, 0.06], pose=tool)
    scene = ap.Scene(objects=[box])
    blocked = robot.collision.check(home, scene=scene)
    print(f"With obstacle: {blocked.status.name}")
    print(f"Collision pair: {blocked.entity_a} and {blocked.entity_b}")
    assert blocked.status == ap.collision.Status.COLLISION

    # The scene override applies to one query only.
    assert robot.collision.check(home).valid


if __name__ == "__main__":
    main()

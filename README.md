<h1 align="center"><img src="media/armplan.svg" width="42" alt=""> ArmPlan</h1>

<p align="center">
  <a href="README_CN.md">简体中文</a> ·
  <a href="https://yuemingbi.github.io/armplan/en.html">Project Homepage</a> ·
  <a href="https://yuemingbi.github.io/armplan/manual-en.html">Python API</a> ·
  <a href="https://pypi.org/project/armplan/">PyPI</a>
</p>

ArmPlan is a lightweight, versatile, and efficient Python library for robotic arm motion planning. It handles kinematics, collision detection, motion planning, and trajectory analysis on the CPU without requiring ROS or a GPU.

## Features

- **Robot modeling** uses a URDF file and meshes to configure a robot manipulator with one or more planning groups.
- **Forward and inverse kinematics** (FK and IK) support continuous tool pose tracking for each planning group.
- **Collision detection** checks for self-collisions and collisions with obstacles represented by geometric shapes or point clouds.
- **Path planning** supports joint targets, pose goals with obstacle avoidance and straight Cartesian paths.
- **Trajectory planning** connects motion stages with stops at specified points or smooth blends at corners.
- **Trajectory analysis** evaluates joint positions, velocities and accelerations at a given time or samples them at fixed intervals.
- **ArmPlan Viewer** lets you configure planning groups, plan motions and play trajectories interactively.

## Quickstart

The examples run on x86-64 and ARM64 Linux systems.

```bash
git clone https://github.com/YuemingBi/armplan.git
cd armplan
```

From the repository root, create a Python virtual environment, install the dependencies and run the example.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python examples/quickstart.py
```

[quickstart.py](examples/quickstart.py) plans a joint motion from `home` to `target` and samples it at 100 Hz. The terminal reports planning time and trajectory duration separately.

## Python examples

This example plans a joint trajectory between two presets in the `arm` group of a six-axis UR5e.

```python
import armplan as ap

robot = ap.load_robot("robots/ur5e/planning.yaml")
arm = robot.group("arm")
start = arm.state_with_preset(robot.neutral_state, "home")
target = arm.state_with_preset(start, "target")
goal = arm.joints_from_state(target)

result = arm.plan_joint(start, goal)
if not result.success:
    raise RuntimeError(f"Joint planning failed: {result.status} {result.message}")
print(f"Trajectory duration: {result.trajectory.duration:.3f} s")
```

All five scripts run independently with the same UR5e configuration. Run `python examples/02_collision.py` to see the collision status change from `VALID` to `COLLISION` when a box is placed at the wrist.

| Example | Python API | What it checks |
| --- | --- | --- |
| [Kinematics](examples/01_kinematics.py) | `fk`, `ik` | Compute a target pose with FK, solve IK from a perturbed joint seed and measure position and rotation errors. |
| [Collision detection](examples/02_collision.py) | `collision.check` | Identify the wrist link touching a 60 mm box in a temporary scene. |
| [Single-stage planning](examples/03_motion_planning.py) | `plan_joint`, `plan_pose`, `plan_line` | Compare duration and final TCP position error for a pose 15% of the way from `home` to `target` in joint space. |
| [Multi-stage planning](examples/04_sequence_planning.py) | `plan_sequence` | Verify zero joint velocity and acceleration at the inspection stop and check the joint positions on return to `home`. |
| [Trajectory sampling](examples/05_trajectory.py) | `evaluate`, `sample` | Inspect the midpoint, sampled peak joint speeds and the exact endpoint. |

## ArmPlan Viewer

The built-in Viewer lets you plan and play a motion interactively.

```bash
armplan setup validate robots/ur5e/planning.yaml
armplan viewer robots/ur5e/planning.yaml --host 127.0.0.1
```

1. Open the URL printed in the terminal. The UR5e starts in the `home` pose.
2. Select the `arm` group and choose the first planning method (joint-space planning).
3. Enter the six joint angles in radians from the `target` preset in the [UR5e configuration](robots/ur5e/planning.yaml).
4. Plan the motion, then play back the trajectory. Drag the timeline to inspect the joint positions at any point.

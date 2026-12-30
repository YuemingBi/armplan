<h1 align="center"><img src="media/armplan.svg" width="42" alt=""> ArmPlan</h1>

<p align="center">
  <a href="README_CN.md">简体中文</a> ·
  <a href="https://yuemingbi.github.io/armplan/en.html">Project Homepage</a> ·
  <a href="https://yuemingbi.github.io/armplan/manual-en.html">Python API</a> ·
  <a href="https://pypi.org/project/armplan/">PyPI</a>
</p>

ArmPlan is a lightweight, versatile, and efficient Python library for robotic arm motion planning. It computes forward and inverse kinematics, detects collisions, plans motions, and analyzes trajectories on the CPU without requiring ROS or a GPU.

## Features

- **Robot modeling** — Generate a robot configuration from a URDF file and its meshes, then define one or more planning groups.
- **Kinematics** — Use forward kinematics (FK) to compute the tool pose and inverse kinematics (IK) to track a sequence of target poses for each planning group.
- **Collision detection** — Check for self-collisions and collisions with obstacles represented by geometric models or point clouds.
- **Motion planning** — Plan joint-space motions, reach target poses while avoiding obstacles, or move the tool along a straight Cartesian path.
- **Trajectory planning** — Combine motion stages into a single trajectory with stops at specified waypoints or smooth blends at corners.
- **Trajectory analysis** — Evaluate joint positions, velocities, and accelerations at a given time or sample them at fixed intervals.
- **ArmPlan Viewer** — Configure planning groups, plan motions, and play back trajectories interactively.

## Quickstart

The examples run on Linux (x86-64 and ARM64).

```bash
git clone https://github.com/YuemingBi/armplan.git
cd armplan
```

From the repository root, create a Python virtual environment, install the dependencies, and run the example.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python examples/quickstart.py
```

[quickstart.py](examples/quickstart.py) plans a joint-space trajectory from `home` to `target` and samples it at 100 Hz. It reports planning time and trajectory duration separately.

## Python examples

This example uses the `arm` planning group to plan a trajectory between two preset configurations of the six-axis UR5e.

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

The five scripts below run independently and share the same UR5e configuration. For example, `python examples/02_collision.py` places a box at the wrist and shows the status changing from `VALID` to `COLLISION`.

| Example | Python API | What it checks |
| --- | --- | --- |
| [Kinematics](examples/01_kinematics.py) | `fk`, `ik` | Compute the tool pose at `home` with FK. Offset the first joint angle by 0.1 rad in the IK seed, solve for the original pose, and measure the position and orientation errors. |
| [Collision detection](examples/02_collision.py) | `collision.check` | Identify the wrist link that collides with a 60 mm cube in a temporary scene. |
| [Single-stage planning](examples/03_motion_planning.py) | `plan_joint`, `plan_pose`, `plan_line` | Interpolate 15% of the way from `home` to `target` in joint space. Compare trajectory durations and final tool center point (TCP) position errors for the three planning methods. |
| [Multi-stage planning](examples/04_sequence_planning.py) | `plan_sequence` | Verify that joint velocities and accelerations are zero at the inspection stop and that all joints return to their `home` positions. |
| [Trajectory sampling](examples/05_trajectory.py) | `evaluate`, `sample` | Evaluate joint positions halfway through the trajectory, find the peak sampled speed of each joint, and verify the final sample time and joint positions. |

## ArmPlan Viewer

Launch the built-in Viewer to plan a motion and play back the resulting trajectory.

```bash
armplan setup validate robots/ur5e/planning.yaml
armplan viewer robots/ur5e/planning.yaml --host 127.0.0.1
```

1. Open the URL printed in the terminal. The UR5e starts in the `home` pose.
2. Select the `arm` planning group. In the planning method menu, choose the first option (joint-space planning).
3. Set the six joint angles to the values listed under `target` in the [UR5e configuration](robots/ur5e/planning.yaml). All angles are in radians.
4. Plan the motion, then play back the trajectory. Drag the timeline to inspect the joint positions at any point.

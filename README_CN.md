<h1 align="center"><img src="media/armplan.svg" width="42" alt=""> ArmPlan</h1>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="https://armplan-motion-preview.yuemingbi.chatgpt.site/">项目首页</a> ·
  <a href="https://armplan-motion-preview.yuemingbi.chatgpt.site/manual.html">Python API</a> ·
  <a href="https://pypi.org/project/armplan/">PyPI</a>
</p>

ArmPlan 是一款轻量、通用且高效的 Python 机械臂运动规划库，可在 CPU 上完成运动学求解、碰撞检测、运动规划与轨迹分析，无需依赖 ROS 或 GPU。

## 功能特性

- **机器人建模**　根据 URDF 和网格文件生成机器人配置，支持多个规划组。
- **运动学求解**　按规划组求解正运动学（FK）和逆运动学（IK），支持连续位姿跟踪。
- **碰撞检测**　检测机械臂自碰撞和环境碰撞，障碍物可用几何模型或点云表示。
- **路径规划与避障**　支持关节、位姿和笛卡尔直线规划，位姿规划可绕过障碍物。
- **轨迹规划**　多段运动可在指定位置停稳，也可在转角处圆滑过渡。
- **轨迹分析**　按指定时刻查询或按固定周期采样关节位置、速度和加速度。
- **交互式可视化**　在 ArmPlan Viewer 中配置规划组、规划运动并播放轨迹。

## 快速开始

示例适用于 Linux x86-64 和 ARM64。

```bash
git clone https://github.com/YuemingBi/armplan.git
cd armplan
```

在仓库根目录创建 Python 虚拟环境，安装依赖并运行示例。

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python examples/quickstart.py
```

[quickstart.py](examples/quickstart.py) 从 `home` 规划到 `target`，按 100 Hz 采样，终端分别显示求解耗时和轨迹时长。

## Python 示例

以 UR5e 六轴机械臂为例，在 `arm` 规划组的两个预设姿态之间规划关节轨迹。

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

五个脚本共用同一套 UR5e 配置，可独立运行。执行 `python examples/02_collision.py` 后，脚本在腕部放置箱体，碰撞状态从 `VALID` 变为 `COLLISION`。

| 示例 | Python API | 验证内容 |
| --- | --- | --- |
| [正逆运动学](examples/01_kinematics.py) | `fk`、`ik` | 由正解得到目标位姿，从偏移的关节初值求逆解，计算位置和姿态误差。 |
| [碰撞检测](examples/02_collision.py) | `collision.check` | 在临时场景中加入边长 60 mm 的箱体，定位与箱体碰撞的腕部连杆。 |
| [单段运动规划](examples/03_motion_planning.py) | `plan_joint`、`plan_pose`、`plan_line` | 从 `home` 向 `target` 做 15% 的关节空间插值，以对应位姿为目标，比较三种方法的轨迹时长和末端位置误差。 |
| [多段运动规划](examples/04_sequence_planning.py) | `plan_sequence` | 验证机械臂在检查点的关节速度和加速度均为零，并核对返回 `home` 后的关节位置。 |
| [轨迹分析与采样](examples/05_trajectory.py) | `evaluate`、`sample` | 查询轨迹中点，统计关节速度的采样峰值，核对终点时刻和位置。 |

## ArmPlan Viewer

使用 ArmPlan 自带的 Viewer 可交互式规划并播放运动。

```bash
armplan setup validate robots/ur5e/planning.yaml
armplan viewer robots/ur5e/planning.yaml --host 127.0.0.1
```

1. 在浏览器中打开终端显示的地址，UR5e 从 `home` 姿态启动。
2. 选择规划组 `arm` 和「关节」规划，在「目标关节」中输入 [UR5e 配置](robots/ur5e/planning.yaml)里的 `target` 值。
3. 点击「规划」，成功后点击「播放」。拖动时间轴可查看各时刻的关节状态。

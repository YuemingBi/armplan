# UR5e model attribution

The UR5e geometry and nominal robot parameters come from
[Universal Robots and the contributors to `ur_description`](https://github.com/UniversalRobots/Universal_Robots_ROS2_Description/tree/d2d53bb3dd80ff343852c01464474fd2aee18453),
commit `d2d53bb3dd80ff343852c01464474fd2aee18453`. The
[upstream license notice](https://github.com/UniversalRobots/Universal_Robots_ROS2_Description/blob/d2d53bb3dd80ff343852c01464474fd2aee18453/README.md#license)
places the UR5e files under the BSD 3-Clause license. The accompanying
[LICENSE](LICENSE) is an unmodified copy of the upstream license.

## Files and adaptations

- `meshes/visual/*.dae` and `meshes/collision/*.stl` are unchanged copies of
  the seven visual and seven collision meshes in
  [`meshes/ur5e`](https://github.com/UniversalRobots/Universal_Robots_ROS2_Description/tree/d2d53bb3dd80ff343852c01464474fd2aee18453/meshes/ur5e).
- `ur5e.urdf` is a standalone adaptation of
  [`urdf/ur_macro.xacro`](https://github.com/UniversalRobots/Universal_Robots_ROS2_Description/blob/d2d53bb3dd80ff343852c01464474fd2aee18453/urdf/ur_macro.xacro)
  using the nominal kinematics, joint limits, inertias and mesh offsets from
  [`config/ur5e`](https://github.com/UniversalRobots/Universal_Robots_ROS2_Description/tree/d2d53bb3dd80ff343852c01464474fd2aee18453/config/ur5e).
  It retains the chain from `base_link` through `wrist_3_link`, including the
  fixed rotation to `base_link_inertia`. Mesh paths are relative to the URDF.
  Auxiliary frames, the world joint and optional accessories are omitted.
- The ArmPlan configuration files define two example poses, offline motion
  limits and a collision cache without sample-based exclusions. These settings
  are for software demonstrations. A physical UR5e requires its own calibration,
  tool definition and validated operating limits.

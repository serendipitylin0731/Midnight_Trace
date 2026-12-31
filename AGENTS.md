# Project workflow

- Keep disk use low. This workspace uses a WSL virtual disk on Windows drive D. Check free space on /mnt/d and the output drive before large builds. Run large packaging jobs one at a time and reuse the existing production build when possible.
- Put temporary screenshots, test reports, traces and packaging scratch files in ignored temporary directories. Clean up the files created by the task promptly, including after a failed or interrupted run. Preserve player data, source assets and requested deliverables.
- Keep generated binaries, archives and test output out of Git. Do not repeatedly commit large files or new copies of preview images for routine changes. Stage specific source files, review staged sizes and use English commit messages.
- Keep verification focused on the requested change. Avoid extra builds and simulations.

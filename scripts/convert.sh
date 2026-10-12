#!/usr/bin/env bash
set -euo pipefail

python scripts/colmap_to_ply.py \
    /mnt/personal/aungsith/benchmarks/custom/itaewon/ours_MoGe1_RoMav2_RoMav2/points3D.txt \
    /mnt/personal/aungsith/benchmarks/custom/itaewon/ours_MoGe1_RoMav2_RoMav2/itaewon.ply \
    --cameras /mnt/personal/aungsith/benchmarks/custom/itaewon/ours_MoGe1_RoMav2_RoMav2/itaewon.json

cp /mnt/personal/aungsith/benchmarks/custom/itaewon/ours_MoGe1_RoMav2_RoMav2/itaewon.ply ~/projects/dgsfm_website/assets/pointclouds/
cp /mnt/personal/aungsith/benchmarks/custom/itaewon/ours_MoGe1_RoMav2_RoMav2/itaewon.json ~/projects/dgsfm_website/assets/pointclouds/

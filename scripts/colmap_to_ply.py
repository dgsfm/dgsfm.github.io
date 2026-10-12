#!/usr/bin/env python3
"""Convert COLMAP points3D.txt to a sampled binary PLY, with no dependencies."""
import argparse
import json
import math
import random
import struct
from pathlib import Path


def read_camera_poses(model_dir):
    """Return world-space camera centers and corner rays (unit camera Z depth).

    COLMAP stores world-to-camera poses. Invert with R.T and -R.T @ t.
    The cones use pinhole intrinsics; lens distortion is intentionally omitted.
    """
    simple = {'SIMPLE_PINHOLE': 3, 'SIMPLE_RADIAL': 4, 'RADIAL': 5,
              'SIMPLE_RADIAL_FISHEYE': 4, 'RADIAL_FISHEYE': 5}
    full = {'PINHOLE': 4, 'OPENCV': 8, 'OPENCV_FISHEYE': 8,
            'FULL_OPENCV': 12, 'FOV': 5, 'THIN_PRISM_FISHEYE': 12}
    intrinsics = {}
    with (Path(model_dir) / 'cameras.txt').open() as stream:
        for line in stream:
            if not line.strip() or line.lstrip().startswith('#'):
                continue
            fields = line.split()
            if len(fields) < 7:
                raise ValueError('Invalid cameras.txt row')
            camera_id, model = int(fields[0]), fields[1]
            width, height = int(fields[2]), int(fields[3])
            params = list(map(float, fields[4:]))
            expected = simple.get(model, full.get(model))
            if expected is None:
                raise ValueError('Unsupported camera model: {}'.format(model))
            if len(params) != expected or not all(math.isfinite(p) for p in params):
                raise ValueError('Invalid intrinsics for camera {}'.format(camera_id))
            if model in simple:
                fx, cx, cy = params[:3]
                fy = fx
            else:
                fx, fy, cx, cy = params[:4]
            
            if min(width, height, fx, fy) <= 0:
                continue
                # raise ValueError('Camera dimensions and focal lengths must be positive')
            intrinsics[camera_id] = [( (u-cx)/fx, (v-cy)/fy, 1.0)
                                     for u, v in [(0, 0), (width, 0), (width, height), (0, height)]]
    cameras = []
    with (Path(model_dir) / 'images.txt').open() as stream:
        while True:
            line = stream.readline()
            if not line:
                break
            if not line.strip() or line.lstrip().startswith('#'):
                continue
            fields = line.split(maxsplit=9)
            if len(fields) != 10:
                raise ValueError('Invalid image pose in images.txt')
            image_id = int(fields[0])
            q = list(map(float, fields[1:5]))
            t = list(map(float, fields[5:8]))
            camera_id = int(fields[8])
            norm = math.sqrt(sum(v*v for v in q))
            if not all(math.isfinite(v) for v in q+t) or not math.isfinite(norm) or norm < 1e-12:
                raise ValueError('Invalid pose for image {}'.format(image_id))
            if camera_id not in intrinsics:
                raise ValueError('Unknown camera {} for image {}'.format(camera_id, image_id))
            w, x, y, z = (v/norm for v in q)
            r = [[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                 [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                 [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]
            def to_world(vector):
                return [sum(r[j][i]*vector[j] for j in range(3)) for i in range(3)]
            cameras.append({'id': image_id, 'name': fields[9].strip(),
                            'position': to_world([-v for v in t]),
                            'corners': [to_world(ray) for ray in intrinsics[camera_id]]})
            # Each image pose is followed by exactly one observations line,
            # including a blank line for images with no observations.
            if stream.readline() == '':
                raise ValueError('Missing observations line for image {}'.format(image_id))
    if not cameras:
        raise ValueError('No registered images found in images.txt')
    return {'version': 1, 'cameras': cameras}


def convert(source, destination, max_points=300000, min_track_length=2):
    if max_points < 1:
        raise ValueError('max_points must be positive')
    if min_track_length < 0:
        raise ValueError('min_track_length cannot be negative')
    rng = random.Random(42)
    points = []
    eligible = 0
    with Path(source).open() as stream:
        for line_number, line in enumerate(stream, 1):
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            fields = line.split()
            if len(fields) < 8 or (len(fields) - 8) % 2:
                raise ValueError('Invalid COLMAP point on line {}'.format(line_number))
            try:
                xyz = tuple(float(v) for v in fields[1:4])
                rgb = tuple(int(v) for v in fields[4:7])
                if not all(math.isfinite(v) for v in xyz) or not all(0 <= v <= 255 for v in rgb):
                    raise ValueError('Invalid position or color')
                packed = struct.pack('<fffBBB', *(xyz + rgb))
            except (ValueError, OverflowError, struct.error) as error:
                raise ValueError('Invalid COLMAP point on line {}: {}'.format(line_number, error))
            if (len(fields) - 8) // 2 < min_track_length:
                continue
            eligible += 1
            if len(points) < max_points:
                points.append(packed)
            else:
                index = rng.randrange(eligible)
                if index < max_points:
                    points[index] = packed
    if not points:
        raise ValueError('No points survived the track-length filter')
    header = ('ply\nformat binary_little_endian 1.0\n'
              'comment Exported from COLMAP points3D.txt\n'
              'element vertex {}\n'
              'property float x\nproperty float y\nproperty float z\n'
              'property uchar red\nproperty uchar green\nproperty uchar blue\n'
              'end_header\n').format(len(points))
    # Exclusive creation prevents accidental replacement of an existing asset.
    with Path(destination).open('xb') as stream:
        stream.write(header.encode('ascii'))
        for point in points:
            stream.write(point)
    return len(points), eligible


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='COLMAP points3D.txt')
    parser.add_argument('destination', type=Path, help='New .ply file')
    parser.add_argument('--max-points', type=int, default=300000)
    parser.add_argument('--min-track-length', type=int, default=2)
    parser.add_argument('--cameras', type=Path, help='Also export camera cones to this JSON file, using cameras.txt and images.txt beside the input')
    args = parser.parse_args()
    try:
        camera_data = read_camera_poses(args.source.parent) if args.cameras else None
        if args.cameras and (args.cameras.exists() or args.cameras.resolve() == args.destination.resolve()):
            raise ValueError('Camera output must be a new file distinct from the PLY output')
        # Validate and serialize before writing either output.
        camera_json = json.dumps(camera_data, separators=(',', ':'), allow_nan=False) if camera_data else None
        count, eligible = convert(args.source, args.destination, args.max_points, args.min_track_length)
        if camera_json:
            with args.cameras.open('x') as stream:
                stream.write(camera_json + '\n')
    except (ValueError, OSError) as error:
        parser.exit(1, 'Error: {}\n'.format(error))
    print('Wrote {:,} of {:,} eligible points to {}'.format(count, eligible, args.destination))
    if camera_data:
        print('Wrote {:,} camera cones to {}'.format(len(camera_data['cameras']), args.cameras))


if __name__ == '__main__':
    main()

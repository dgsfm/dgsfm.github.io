import importlib.util
import math
import struct
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('converter', Path(__file__).resolve().parents[1] / 'scripts' / 'colmap_to_ply.py')
converter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(converter)


class ConverterTests(unittest.TestCase):
    def test_camera_world_poses_intrinsics_and_empty_observations(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'cameras.txt').write_text('1 PINHOLE 800 600 800 1200 400 300\n')
            q = math.sqrt(.5)
            (root / 'images.txt').write_text(
                '# Two registered images sharing intrinsics\n'
                '7 1 0 0 0 1 2 3 1 first image.jpg\n\n'
                '9 {q} 0 0 {q} 1 2 3 1 second.jpg\n0 0 -1\n'.format(q=q))
            data = converter.read_camera_poses(root)
            first, second = data['cameras']
            self.assertEqual(first['name'], 'first image.jpg')
            self.assertEqual(first['position'], [-1, -2, -3])
            self.assertEqual(first['corners'][0], [-.5, -.25, 1])
            self.assertEqual(first['corners'][2], [.5, .25, 1])
            for actual, expected in zip(second['position'], [-2, 1, -3]):
                self.assertAlmostEqual(actual, expected)
            for actual, expected in zip(second['corners'][0], [-.25, .5, 1]):
                self.assertAlmostEqual(actual, expected)

    def test_simple_camera_and_invalid_pose(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'cameras.txt').write_text('1 SIMPLE_RADIAL 800 600 400 300 200 0.1\n')
            (root / 'images.txt').write_text('1 1 0 0 0 0 0 0 1 image.jpg\n\n')
            self.assertEqual(converter.read_camera_poses(root)['cameras'][0]['corners'][0], [-.75, -.5, 1])
            (root / 'images.txt').write_text('1 0 0 0 0 0 0 0 1 image.jpg\n\n')
            with self.assertRaisesRegex(ValueError, 'Invalid pose'):
                converter.read_camera_poses(root)
            (root / 'cameras.txt').write_text('1 UNKNOWN 800 600 400 300 200\n')
            with self.assertRaisesRegex(ValueError, 'Unsupported camera model'):
                converter.read_camera_poses(root)

    def test_binary_colors_filter_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as folder:
            source, target = Path(folder) / 'points3D.txt', Path(folder) / 'cloud.ply'
            source.write_text('# COLMAP\n1 1 2 3 255 128 0 0.1 1 0 2 0\n2 4 5 6 0 0 0 0.1 1 0\n')
            self.assertEqual(converter.convert(source, target), (1, 1))
            header, payload = target.read_bytes().split(b'end_header\n')
            self.assertIn(b'element vertex 1', header)
            self.assertEqual(struct.unpack('<fffBBB', payload), (1, 2, 3, 255, 128, 0))
            with self.assertRaises(FileExistsError):
                converter.convert(source, target)

    def test_deterministic_bounded_sample(self):
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder) / 'points3D.txt'
            source.write_text(''.join('{} {} 0 0 10 20 30 0 1 0 2 0\n'.format(i, i) for i in range(100)))
            a, b = Path(folder) / 'a.ply', Path(folder) / 'b.ply'
            self.assertEqual(converter.convert(source, a, 10), (10, 100))
            converter.convert(source, b, 10)
            self.assertEqual(a.read_bytes(), b.read_bytes())

    def test_invalid_input_does_not_create_output(self):
        with tempfile.TemporaryDirectory() as folder:
            source, target = Path(folder) / 'points3D.txt', Path(folder) / 'a.ply'
            for value in ['nan', '1e40']:
                source.write_text('1 {} 0 0 10 20 30 0 1 0 2 0\n'.format(value))
                with self.assertRaises(ValueError):
                    converter.convert(source, target)
                self.assertFalse(target.exists())


if __name__ == '__main__':
    unittest.main()

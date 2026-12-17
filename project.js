// All publication metadata and media paths live here. Paths are relative to index.html.
// Leave unavailable publication fields empty; the site will not invent them.
export const project = {
  title: 'Depth-Guided Scale-Aware Global Structure-from-Motion',
  venue: 'ACCV 2026 (Oral)',
  award: 'Best Paper Award', // Highlighted badge beside the venue; leave empty to hide it.
  authors: [
    { name: 'Sithu Aung', affiliation: '1', url: 'https://sithu31296.github.io/' },
    { name: 'Viktor Kocur', affiliation: '2', url: 'https://github.com/kocurvik' },
    { name: 'Yaqing Ding', affiliation: '3', url: 'https://scholar.google.com/citations?hl=zh-CN&user=DkrdHFgAAAAJ' },
    { name: 'Torsten Sattler', affiliation: '4', url: 'https://tsattler.github.io/' },
    { name: 'Zuzana Kukelova', affiliation: '1', url: 'https://cmp.felk.cvut.cz/~kukelova/' },
  ],
  affiliations: '¹ VRG, FEE, Czech Technical University in Prague · ² FMPH, Comenius University in Bratislava · ³ Southeast University · ⁴ CIIRC, Czech Technical University in Prague',
  paperUrl: 'https://arxiv.org/abs/2607.09507',
  codeUrl: 'https://github.com/sithu31296/DGSfM',
  abstract: 'Global Structure-from-Motion (SfM) is an efficient paradigm for recovering camera poses and sparse 3D structure from unordered images. However, its reliance on scale-ambiguous epipolar geometry makes global positioning sensitive to noisy baseline estimates and weak view-graph constraints, while false edges from visually ambiguous pairs can further degrade reconstruction. We propose DGSfM, a depth-aware global SfM pipeline that uses monocular depth maps as a scalable prior while preserving explicit multi-view optimization. For each image pair, we use a depth-aware relative pose solver to convert scale-ambiguous epipolar constraints into scale-aware relative pose constraints. We further improve robustness through view-graph filtering and depth-consistency-based correspondence pruning, which suppress false edges and matches that remain plausible under epipolar geometry alone. Finally, global scale averaging and depth-guided pose-point initialization align monocular depth maps into a common reconstruction scale and provide stable initialization for global positioning and bundle adjustment. Experiments on ETH3D and IMC2021 show that DGSfM consistently improves over strong global SfM baselines across sparse and dense matching front-ends, achieving substantial gains in pose accuracy.',
  bibtex: `@InProceedings{Aung_2026_ACCV,
    author    = {Aung, Sithu and Kocur, Viktor and Ding, Yaqing and Sattler, Torsten and Kukelova, Zuzana},
    title     = {DGSfM: Depth-Guided Scale-Aware Global Structure-from-Motion},
    booktitle = {Proceedings of the Asian Conference on Computer Vision (ACCV)},
    month     = {December},
    year      = {2026},
    pages     = {50-67}
}`,
  scenes: [
    {
      id: 'itaewon', 
      name: 'Itaewon Main Road', 
      src: 'assets/pointclouds/itaewon.ply', 
      cameras: 'assets/pointclouds/itaewon.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0.0, 0.0, 0.0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'dancing_house', 
      name: 'Dancing House', 
      src: 'assets/pointclouds/dancing_house.ply', 
      cameras: 'assets/pointclouds/dancing_house.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0.0, 0.0, 0.0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'yangon_court', 
      name: 'Yangon Court', 
      src: 'assets/pointclouds/yangon_court.ply', 
      cameras: 'assets/pointclouds/yangon_court.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0.0, 0.0, 0.0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'london_bridge', 
      name: 'London Bridge', 
      src: 'assets/pointclouds/london_bridge.ply', 
      cameras: 'assets/pointclouds/london_bridge.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0.0, 0.0, 0.0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'golden_rock', 
      name: 'Golden Rock', 
      src: 'assets/pointclouds/golden_rock.ply', 
      cameras: 'assets/pointclouds/golden_rock.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0.0, 0.0, 0.0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'gwanhwamun_gate', 
      name: 'Gwanhwamun Gate', 
      src: 'assets/pointclouds/gwanhwamun_gate.ply', 
      cameras: 'assets/pointclouds/gwanhwamun_gate.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0.0, 0.0, 0.0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'kyoto_tree', 
      name: 'Kyoto Tree', 
      src: 'assets/pointclouds/kyoto_tree.ply', 
      cameras: 'assets/pointclouds/kyoto_tree.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0.0, 0.0, 0.0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'memorial', 
      name: 'Memorial', 
      src: 'assets/pointclouds/memorial.ply', 
      cameras: 'assets/pointclouds/memorial.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0.0, 0.0, 0.0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'courtyard', 
      name: 'Courtyard', 
      src: 'assets/pointclouds/courtyard.ply', 
      cameras: 'assets/pointclouds/courtyard.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0, 0, 0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'terrains', 
      name: 'Terrains', 
      src: 'assets/pointclouds/terrains.ply', 
      cameras: 'assets/pointclouds/terrains.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0, 0, 0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'boulders', 
      name: 'Boulders', 
      src: 'assets/pointclouds/boulders.ply', 
      cameras: 'assets/pointclouds/boulders.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0, 0, 0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    {
      id: 'terrace_2', 
      name: 'Terrace_2', 
      src: 'assets/pointclouds/terrace_2.ply', 
      cameras: 'assets/pointclouds/terrace_2.json', // Optional camera poses.
      alignment: 'cameras',       // Estimate upright orientation from camera poses.
      up: 'z',                    // Fallback axis if camera alignment is unavailable.
      rotation: [0, 0, 0],        // Fallback/manual XYZ rotation, in radians.
      caption: 'DGSfM with RoMav2.',
    },
    // { id: 'courtyard', name: 'Courtyard', demo: 'courtyard', caption: 'Synthetic architectural geometry demonstrates the viewer. This is not a DGSfM result.' },
    // { id: 'terraces', name: 'Terraces', demo: 'terraces', caption: 'Synthetic stepped geometry demonstrates the viewer. This is not a DGSfM result.' },
    // { id: 'garden', name: 'Garden', src: 'assets/pointclouds/garden.ply', cameras: 'assets/pointclouds/garden.cameras.json', up: 'z', rotation: [0, 0, 0], caption: 'DGSfM reconstruction of Garden.' },
  ],
  media: [
    {
      title: 'Golden Rock',
      caption: 'DGSfM reconstruction of Internet Image Collection.',
      type: 'image',
      src: 'assets/media/gifs/golden_rock_with_images.gif',
    },
    {
      title: 'Dancing House',
      caption: 'DGSfM reconstruction of Internet Image Collection.',
      type: 'image',
      src: 'assets/media/gifs/dancing_house_with_images.gif',
    },
    {
      title: 'Gwanhwamun Gate',
      caption: 'DGSfM reconstruction of Internet Image Collection.',
      type: 'image',
      src: 'assets/media/gifs/gwanhwamun_gate_with_images.gif',
    },
    {
      title: 'Yangon Court',
      caption: 'DGSfM reconstruction of Internet Image Collection.',
      type: 'image',
      src: 'assets/media/gifs/yangon_court_with_images.gif',
    },
    {
      title: 'Kyoto Tree',
      caption: 'DGSfM reconstruction of Self-captured Video Sequence.',
      type: 'image',
      src: 'assets/media/gifs/kyoto_tree_with_images.gif',
    },
    {
      title: 'Itaewon Main Road',
      caption: 'DGSfM reconstruction of Self-captured Image Collection.',
      type: 'image',
      src: 'assets/media/gifs/itaewon_with_images.gif',
    },
    // { title: 'Orbit around the scene', caption: 'Reconstruction turntable', type: 'video', src: '' },
    // { title: 'Move through the reconstruction', caption: 'Camera fly-through', type: 'video', src: '' },
    // { title: 'Garden', caption: 'DGSfM reconstruction.', type: 'video', src: 'assets/media/garden.mp4', poster: 'assets/media/garden.jpg' },
    // { title: 'Comparison', caption: 'Describe the methods shown.', type: 'image', src: 'assets/media/comparison.gif' },
  ],
};

import { Track } from '../types/music';

export const BUILTIN_TRACKS: Track[] = [
  {
    id: 'track-midnight-vinyl',
    title: 'Surco de Medianoche',
    artist: 'Mateo Valdés',
    album: 'Sesiones en Cinta I',
    genre: 'Lo-Fi Analógico',
    duration: 32,
    bpm: 84,
    musicalKey: 'Fa maj7',
    format: 'WAV · 24-bit',
    folderName: 'Sesiones de Estudio',
    coverUrl: '/src/assets/images/cover_midnight_vinyl_1797268211506.jpg',
    accentColor: '#EA580C',
    synthPreset: 'midnight',
    lyrics: `[00:00.00] Gira la aguja sobre el vinilo oscuro
[00:05.50] Luces tenues en la mesa de mezcla
[00:11.00] La ciudad duerme bajo el ruido de cinta
[00:17.00] Acordes cálidos flotan en la madrugada
[00:23.00] Cada compás guarda un instante quieto
[00:28.00] Hasta que vuelve a empezar el surco`,
    addedAt: 1730000001000,
  },
  {
    id: 'track-nordic-concrete',
    title: 'Luz en Hormigón',
    artist: 'Clara Lindqvist',
    album: 'Arquitectura Sonora',
    genre: 'Minimalista',
    duration: 32,
    bpm: 96,
    musicalKey: 'Re menor',
    format: 'WAV · 24-bit',
    folderName: 'Sesiones de Estudio',
    coverUrl: '/src/assets/images/cover_nordic_concrete_1797268211157.jpg',
    accentColor: '#94A3B8',
    synthPreset: 'minimal',
    lyrics: `[00:00.00] Sombras diagonales cruzan el patio gris
[00:06.00] Notas precisas caen sobre la piedra fría
[00:13.00] El eco dibuja líneas en el silencio
[00:20.00] Tarde limpia, aire inmóvil y claro
[00:26.50] Último destello antes del ocaso`,
    addedAt: 1730000002000,
  },
  {
    id: 'track-analog-horizon',
    title: 'Horizonte Analógico',
    artist: 'Sora & Elías',
    album: 'Mareas del Norte',
    genre: 'Ambient',
    duration: 36,
    bpm: 72,
    musicalKey: 'Sol maj9',
    format: 'WAV · 24-bit',
    folderName: 'Sesiones de Estudio',
    coverUrl: '/src/assets/images/cover_analog_horizon_1797268212734.jpg',
    accentColor: '#F97316',
    synthPreset: 'ambient',
    lyrics: `[00:00.00] Mar en calma bajo un cielo ámbar
[00:08.00] Se borra la línea entre agua y bruma
[00:16.00] Respiran lento los filtros analógicos
[00:24.00] Reflejo dorado en el horizonte abierto`,
    addedAt: 1730000003000,
  },
  {
    id: 'track-modular-studio',
    title: 'Taller Modular',
    artist: 'Estudio Koma',
    album: 'Osciladores de Nogal',
    genre: 'Synthwave',
    duration: 32,
    bpm: 112,
    musicalKey: 'La menor',
    format: 'WAV · 24-bit',
    folderName: 'Sesiones de Estudio',
    coverUrl: '/src/assets/images/cover_modular_studio_1797268212187.jpg',
    accentColor: '#D97706',
    synthPreset: 'modular',
    lyrics: `[00:00.00] Pulso constante en el panel de nogal
[00:06.50] Cables cruzados despiertan el arpegio
[00:13.00] Sube la resonancia con el filtro abierto
[00:20.00] Ritmo eléctrico en el cuarto de válvulas
[00:26.00] Oscilación pura hasta el cierre`,
    addedAt: 1730000004000,
  },
  {
    id: 'track-rain-tokyo',
    title: 'Lluvia en Shibuya',
    artist: 'Kenji Takahashi',
    album: 'Cristal Húmedo',
    genre: 'Jazz Electrónico',
    duration: 34,
    bpm: 80,
    musicalKey: 'Mi♭ maj7',
    format: 'WAV · 24-bit',
    folderName: 'Sesiones de Estudio',
    coverUrl: '/src/assets/images/cover_rain_tokyo_1797268213301.jpg',
    accentColor: '#F59E0B',
    synthPreset: 'rain',
    lyrics: `[00:00.00] Gotas suaves resbalan por el cristal
[00:07.00] Neones cálidos se funden en la avenida
[00:14.00] Un piano eléctrico acompaña la lluvia
[00:22.00] Pasos lejanos bajo paraguas nocturnos`,
    addedAt: 1730000005000,
  },
  {
    id: 'track-solar-eclipse',
    title: 'Eclipse Solar',
    artist: 'Nadia Roldán',
    album: 'Órbita Terracota',
    genre: 'Deep House',
    duration: 32,
    bpm: 118,
    musicalKey: 'Mi menor',
    format: 'WAV · 24-bit',
    folderName: 'Sesiones de Estudio',
    coverUrl: '/src/assets/images/cover_solar_eclipse_1797268213286.jpg',
    accentColor: '#FF5A1F',
    synthPreset: 'eclipse',
    lyrics: `[00:00.00] Sombra perfecta sobre el aro terracota
[00:07.00] Bajo profundo marcando el pulso
[00:14.00] Gira la órbita en la pista nocturna
[00:22.00] Luz oculta que vuelve a brillar`,
    addedAt: 1730000006000,
  },
];

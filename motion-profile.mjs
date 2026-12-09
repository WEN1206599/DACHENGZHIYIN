export function getMotionProfile(isCompact) {
  if (isCompact) {
    return {
      ringShardCount: 12,
      centerColumns: 4,
      centerRows: 4,
      portraitParticleColumns: 6,
      portraitParticleRows: 6,
      landscapeParticleColumns: 8,
      landscapeParticleRows: 4,
      animatedFilterBlur: false,
    };
  }

  return {
    ringShardCount: 18,
    centerColumns: 6,
    centerRows: 6,
    portraitParticleColumns: 10,
    portraitParticleRows: 10,
    landscapeParticleColumns: 14,
    landscapeParticleRows: 7,
    animatedFilterBlur: true,
  };
}

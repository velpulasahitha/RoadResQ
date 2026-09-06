/**
 * Haversine distance calculator between two geographic coordinate points (in kilometers).
 */
export const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) {
    return 999;
  }

  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 10) / 10; // 1 decimal place (e.g. 1.4 km)
};

/**
 * Multi-factor Mechanic Matching & Ranking Algorithm:
 *
 * 1. FILTERING:
 *    - Must be verified (verified === true)
 *    - Must be available/online (availability === true)
 *    - Must support the breakdown vehicle type (e.g. CAR, BIKE, SUV)
 *
 * 2. RANKING SCORE:
 *    - Distance Score: Max 50 pts (D closer to 0 => higher score)
 *    - Rating Score: Max 35 pts ((rating / 5.0) * 35)
 *    - Specialization Relevance: +15 pts bonus if problem symptoms match mechanic specialization
 *    - Experience / Rating Count: +5 pts bonus for established providers
 *
 * Total Score = Distance + Rating + Specialization + Experience (Max ~105 pts)
 */
export const rankMechanics = (mechanics, requestLat, requestLng, vehicleType, problemDescription = '') => {
  const normalizedVehicleType = (vehicleType || 'CAR').toUpperCase();
  const lowerProblem = (problemDescription || '').toLowerCase();

  // 1. FILTERING
  const eligibleMechanics = mechanics.filter((mech) => {
    // Condition 1: Must be online
    if (!mech.availability) return false;

    // Condition 2: Must be verified
    if (!mech.verified) return false;

    // Condition 3: Supported vehicles check
    const supported = Array.isArray(mech.supported_vehicles)
      ? mech.supported_vehicles.map((v) => v.toUpperCase())
      : ['CAR', 'BIKE', 'SUV'];

    if (!supported.includes(normalizedVehicleType)) {
      return false;
    }

    return true;
  });

  // 2. SCORING & RANKING
  const ranked = eligibleMechanics.map((mech) => {
    const distanceKm = calculateDistanceKm(
      requestLat,
      requestLng,
      mech.latitude,
      mech.longitude
    );

    // Distance Score: 50 pts at 0km, reduces with distance (0 pts at 25km+)
    const distanceScore = Math.max(0, 50 - distanceKm * 2);

    // Rating Score: up to 35 pts
    const ratingValue = parseFloat(mech.rating) || 4.5;
    const ratingScore = (ratingValue / 5.0) * 35;

    // Specialization matching keywords
    let specializationScore = 0;
    const reasons = [];

    const specText = (mech.specialization || '').toLowerCase();
    const problemKeywords = [
      { key: 'battery', match: ['battery', 'jumpstart', 'electrical', 'lights'] },
      { key: 'tyre', match: ['tyre', 'puncture', 'flat', 'wheel'] },
      { key: 'engine', match: ['engine', 'overheating', 'smoke', 'radiator'] },
      { key: 'brake', match: ['brake', 'stopping', 'pedal'] },
      { key: 'bike', match: ['bike', 'two-wheeler', 'scooter', 'motorcycle'] }
    ];

    for (const group of problemKeywords) {
      const hasProblemKeyword = group.match.some((w) => lowerProblem.includes(w));
      const hasSpecKeyword = group.match.some((w) => specText.includes(w));

      if (hasProblemKeyword && hasSpecKeyword) {
        specializationScore = 15;
        reasons.push(`Specialist in ${group.key} diagnostics`);
        break;
      }
    }

    // Experience bonus
    const totalRatings = parseInt(mech.total_ratings, 10) || 0;
    const expBonus = totalRatings > 20 ? 5 : totalRatings > 5 ? 2 : 0;

    const totalScore = Math.round(distanceScore + ratingScore + specializationScore + expBonus);

    if (distanceKm <= 2.0) reasons.unshift(`Nearby (${distanceKm} km away)`);
    if (ratingValue >= 4.8) reasons.push(`Top rated (${ratingValue}★)`);

    // Estimated arrival time: ~3 mins per km + 5 min prep
    const etaMinutes = Math.max(8, Math.round(distanceKm * 3.5 + 5));

    return {
      ...mech,
      distanceKm,
      etaMinutes,
      score: totalScore,
      recommendationReasons: reasons.length > 0 ? reasons : ['Verified partner mechanic']
    };
  });

  // Sort descending by score
  ranked.sort((a, b) => b.score - a.score);

  return ranked;
};

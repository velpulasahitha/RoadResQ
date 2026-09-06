import { supabase } from '../config/supabase.js';

const DEMO_MECHANICS = [
  {
    email: 'apex_motors@roadresq.com',
    password: 'Password123!',
    name: 'Rajesh Kumar (Apex Auto)',
    phone: '+91 98765 00001',
    profile: {
      workshop_name: 'Apex QuickFix & Diagnostic Care',
      workshop_address: 'Plot 42, Near Forum Mall, Kukatpally, Hyderabad',
      specialization: 'General Auto & Electrical Repair',
      supported_vehicles: ['CAR', 'BIKE', 'SUV'],
      latitude: 17.4930,
      longitude: 78.3990,
      availability: true,
      rating: 4.90,
      total_ratings: 38,
      verified: true
    }
  },
  {
    email: 'speedy_auto@roadresq.com',
    password: 'Password123!',
    name: 'Suresh Verma (Speedy Assist)',
    phone: '+91 98765 00002',
    profile: {
      workshop_name: 'Speedy 24/7 Roadside Rescue',
      workshop_address: 'Phase 3, KPHB Colony, Hyderabad',
      specialization: 'Engine, Battery & Flat Tyres',
      supported_vehicles: ['CAR', 'SUV', 'TRUCK'],
      latitude: 17.5010,
      longitude: 78.3880,
      availability: true,
      rating: 4.75,
      total_ratings: 24,
      verified: true
    }
  },
  {
    email: 'city_two_wheelers@roadresq.com',
    password: 'Password123!',
    name: 'Anil Reddy (City Bike Clinic)',
    phone: '+91 98765 00003',
    profile: {
      workshop_name: 'City Two-Wheeler Emergency Clinic',
      workshop_address: 'Near Cyber Towers, Hitec City, Hyderabad',
      specialization: 'Two-Wheeler Specialization & Electrical',
      supported_vehicles: ['BIKE'],
      latitude: 17.4720,
      longitude: 78.3600,
      availability: false, // OFFLINE test
      rating: 4.60,
      total_ratings: 15,
      verified: true
    }
  },
  {
    email: 'unverified_garage@roadresq.com',
    password: 'Password123!',
    name: 'Local Auto Garage',
    phone: '+91 98765 00004',
    profile: {
      workshop_name: 'Unverified Quick Fixer',
      workshop_address: 'JNTU Road, Kukatpally, Hyderabad',
      specialization: 'General Repair',
      supported_vehicles: ['CAR', 'BIKE'],
      latitude: 17.4900,
      longitude: 78.3950,
      availability: true,
      rating: 3.50,
      total_ratings: 4,
      verified: false // UNVERIFIED test
    }
  }
];

export const seedDemoMechanics = async () => {
  console.log('--- SEEDING DEMO MECHANICS ---');
  for (const mech of DEMO_MECHANICS) {
    try {
      // 1. Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: mech.email,
        password: mech.password,
        options: {
          data: {
            role: 'MECHANIC',
            name: mech.name,
            phone: mech.phone
          }
        }
      });

      let userId = authData?.user?.id;

      if (!userId) {
        // User already exists, fetch user id from public.users
        const { data: existingUser } = await supabase
          .from('users')
          .select('id')
          .eq('email', mech.email)
          .single();
        userId = existingUser?.id;
      }

      if (!userId) {
        console.warn(`Could not determine user id for ${mech.email}`);
        continue;
      }

      // 2. Ensure public.users entry
      await supabase.from('users').upsert({
        id: userId,
        email: mech.email,
        role: 'MECHANIC',
        name: mech.name,
        phone: mech.phone,
        status: 'ACTIVE'
      });

      // 3. Upsert mechanic profile
      const { error: mechError } = await supabase
        .from('mechanics')
        .upsert({
          user_id: userId,
          phone: mech.phone,
          ...mech.profile
        }, { onConflict: 'user_id' });

      if (mechError) {
        console.error(`Error inserting mechanic profile for ${mech.email}:`, mechError.message);
      } else {
        console.log(`✓ Seeded mechanic: ${mech.profile.workshop_name} (${mech.email})`);
      }
    } catch (err) {
      console.error(`Seed error for ${mech.email}:`, err.message);
    }
  }
  console.log('--- DEMO MECHANICS SEEDING COMPLETED ---');
};

// If run directly via node
if (process.argv[1]?.endsWith('seedMechanics.js')) {
  seedDemoMechanics().then(() => process.exit(0));
}

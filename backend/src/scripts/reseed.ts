import { init_database } from '../config/database';

init_database()
  .then(() => {
    console.log('Database synced and seeded successfully');
    process.exit(0);
  })
  .catch((err: any) => {
    console.error('Failed:', err.message);
    process.exit(1);
  });

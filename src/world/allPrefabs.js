import { prefabs } from './prefabs.js';
import { cityPrefabs } from './prefabsCity.js';
import { mountainPrefabs } from './prefabsMountain.js';

// Every destructible object the maps can use.
Object.assign(prefabs, cityPrefabs, mountainPrefabs);
export { prefabs };

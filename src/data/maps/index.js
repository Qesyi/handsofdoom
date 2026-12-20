import village from './village.js';
import forest from './forest.js';
import ruins from './ruins.js';
import city from './city.js';
import mountain from './mountain.js';

// Add a new map by creating a file here and listing it.
export const maps = [village, forest, ruins, city, mountain];
export const getMap = (id) => maps.find((m) => m.id === id) ?? maps[0];

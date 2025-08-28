import { EventEmitter } from 'events';

/**
 * Event bus for vendor lifecycle events (Approved/Denied).
 */
export const vendorEvents = new EventEmitter();

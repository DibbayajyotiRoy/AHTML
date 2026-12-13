import { existingFixtures } from './existing.js';
import { ecomBag } from './ecom-bag.js';
import { saasPricing } from './saas-pricing.js';
import { docsApi } from './docs-api.js';
import { bookingHotel } from './booking-hotel.js';
import { productReviews } from './product-reviews.js';
import type { Fixture } from '../lib/types.js';

/** 3 reused from examples/benchmark + 5 written for this benchmark. */
export const allFixtures = (): Fixture[] => [...existingFixtures(), ecomBag, saasPricing, docsApi, bookingHotel, productReviews];

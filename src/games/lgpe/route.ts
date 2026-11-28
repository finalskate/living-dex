/* Itinéraire de Let's Go : le routeur commun (games/route.ts) sur ses données. */
import { createRoute } from '../route';
import { LGPE } from './engine';

export type { Via, Need, RouteStep, RouteResult, Neighbor, Suggestion, TourStop } from '../route';
export const LGPE_ROUTE = createRoute(LGPE);
export const { needText, findRoute, stepText, neighbors, suggestNext, routeSummary, dayTour } = LGPE_ROUTE;

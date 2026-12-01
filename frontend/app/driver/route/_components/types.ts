import { OptimizedStopItem } from '@/components/RouteOptimizationMap';

export type GpsStatus = 'acquiring' | 'ready' | 'denied';

export interface UnroutedOrderItem {
  orderId: number;
  trackingNumber: string;
  receiverName: string;
  address: string;
  reason: string;
}

export interface RouteOptimizationResponse {
  origin: { lat: number; lng: number } | null;
  originType: 'DRIVER_GPS' | 'FIRST_ORDER' | 'NONE';
  totalStops: number;
  totalDistanceKm: number;
  totalEstimatedDurationMin: number;
  unoptimizedTotalDistanceKm: number;
  savedDistanceKm: number;
  savingsPercentage: number;
  stops: OptimizedStopItem[];
  unroutedOrders: UnroutedOrderItem[];
  googleMapsUrl: string | null;
}

export type { OptimizedStopItem };

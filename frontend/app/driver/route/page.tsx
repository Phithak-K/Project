'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';
import { getCookie } from '@/lib/cookies';
import {
  GpsStatus,
  OptimizedStopItem,
  RouteOptimizationResponse,
} from './_components/types';
import RouteTopNav from './_components/RouteTopNav';
import RoutePageHeader from './_components/RoutePageHeader';
import RouteEmptyState from './_components/RouteEmptyState';
import RouteSummaryMetrics from './_components/RouteSummaryMetrics';
import RouteMapSection from './_components/RouteMapSection';
import RouteStopsList from './_components/RouteStopsList';

export default function DriverRouteOptimizationPage() {
  const router = useRouter();
  const [data, setData] = useState<RouteOptimizationResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>('acquiring');

  // ตรวจสอบสิทธิ์คนขับ
  useEffect(() => {
    const role = getCookie('role');
    if (!role || role !== 'Driver') {
      router.push('/login');
    }
  }, [router]);

  // ขอพิกัด GPS ปัจจุบันของคนขับ
  const acquireGPS = useCallback((): Promise<{ lat: number; lng: number } | null> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        Promise.resolve().then(() => setGpsStatus('denied'));
        resolve(null);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setGpsStatus('ready');
          resolve(coords);
        },
        (error) => {
          console.warn('GPS geolocation warning:', error.message);
          setGpsStatus('denied');
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 10000 },
      );
    });
  }, []);

  // ดึงข้อมูลเส้นทางที่ถูกจัดลำดับแล้วจาก Backend
  const fetchOptimizedRoute = useCallback(async (forcedCoords?: { lat: number; lng: number } | null) => {
    try {
      const coords = forcedCoords !== undefined ? forcedCoords : await acquireGPS();
      let query = '';
      if (coords) {
        query = `?lat=${coords.lat}&lng=${coords.lng}`;
      }

      const res = await fetch(`/api/proxy/orders/driver/route-optimization${query}`);
      if (res.ok) {
        const json: RouteOptimizationResponse = await res.json();
        setData(json);
      } else {
        toast.error('ไม่สามารถคำนวณเส้นทางได้ กรุณาลองใหม่อีกครั้ง');
      }
    } catch (err) {
      console.error('Failed to fetch optimized route:', err);
      toast.error('การเชื่อมต่อขัดข้อง');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [acquireGPS]);

  useEffect(() => {
    let cancelled = false;
    const initRoute = async () => {
      const coords = await acquireGPS();
      if (!cancelled) {
        await fetchOptimizedRoute(coords);
      }
    };
    void initRoute();
    return () => {
      cancelled = true;
    };
  }, [acquireGPS, fetchOptimizedRoute]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    setGpsStatus('acquiring');
    toast.loading('กำลังตรวจพิกัดและจัดเส้นทางใหม่...', { id: 'route-refresh' });
    const coords = await acquireGPS();
    await fetchOptimizedRoute(coords);
    toast.success('อัปเดตเส้นทางเรียบร้อยแล้ว', { id: 'route-refresh' });
  };

  const handleOpenGoogleMaps = () => {
    if (!data?.googleMapsUrl) {
      toast.error('ไม่พบลิงก์นำทาง Google Maps หรือยังไม่มีจุดจัดส่ง');
      return;
    }
    window.open(data.googleMapsUrl, '_blank', 'noopener,noreferrer');
  };

  const handleOpenSingleStop = (stop: OptimizedStopItem) => {
    const originStr = data?.origin ? `${data.origin.lat},${data.origin.lng}` : '';
    const destStr = `${stop.lat},${stop.lng}`;
    const singleUrl = originStr
      ? `https://www.google.com/maps/dir/?api=1&origin=${originStr}&destination=${destStr}&travelmode=driving`
      : `https://www.google.com/maps/search/?api=1&query=${destStr}`;
    window.open(singleUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="sp-page min-h-screen">
      <Toaster position="top-right" />

      {/* ── Navbar ── */}
      <RouteTopNav isRefreshing={isRefreshing} onRefresh={handleManualRefresh} />

      <main className="max-w-[760px] mx-auto py-8 px-4 sm:px-6">
        {/* ── Page Header ── */}
        <RoutePageHeader gpsStatus={gpsStatus} />

        {isLoading || !data || data.totalStops === 0 ? (
          <RouteEmptyState isLoading={isLoading} />
        ) : (
          <div className="space-y-6">
            <RouteSummaryMetrics
              data={data}
              onOpenGoogleMaps={handleOpenGoogleMaps}
            />
            <RouteMapSection data={data} />
            <RouteStopsList
              totalStops={data.totalStops}
              stops={data.stops}
              onOpenSingleStop={handleOpenSingleStop}
            />
          </div>
        )}
      </main>
    </div>
  );
}

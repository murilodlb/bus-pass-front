'use client';

import { getTripById } from "@/services/trips";
import { TripType } from "@/types/trip";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

export interface TripDetailsProps {
    initialTrip?: TripType | null;
}

const TripDetails = ({ initialTrip = null }: TripDetailsProps) => {
    const pageParams = useParams();
    const { id } = pageParams;
    const [trip, setTrip] = useState<TripType | null>(initialTrip);

    useEffect(() => {
        if (initialTrip || !id) {
            return;
        }

        let cancelled = false;

        const fetchTrip = async () => {
            try {
                const data = await getTripById(Number(id));
                if (!cancelled) {
                    setTrip(data);
                }
            } catch (error) {
                console.error("Erro ao buscar detalhes da viagem:", error);
            }
        };

        void fetchTrip();

        return () => {
            cancelled = true;
        };
    }, [id, initialTrip]);

    return (
        <div>
            <div className="p-5 border border-default rounded-base list-disc max-w-lg">
                    <ul>
                        <li>Origem: {trip?.origin}</li>
                        <li>Destino: {trip?.destination}</li>
                        <li>Hora de Saída: {trip?.departureTime ? new Date(trip.departureTime).toLocaleString() : ''}</li>
                        <li>Tipo: {trip?.type}</li>
                    </ul>
                </div>
                <div className="mt-5">
                    <p>{trip?.details}</p>
            </div>
        </div>
    );
}

export default TripDetails;
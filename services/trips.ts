import { TripType } from "@/types/trip";
import api from "./api";

// CRUD Viagens

// Create
export async function createTrip(trip: TripType): Promise<TripType> {
    try {
        const response = await api.post<TripType>("/trips", trip);
        return response.data;
    } catch (error) {
        console.error("Erro ao criar viagem:", error);
        throw error;
    }
}

// Read
export async function readTrips(): Promise<TripType[]> {
    try {
        const response = await api.get<TripType[]>("/trips");
        return response.data;
    } catch (error) {
        console.error("Erro ao ler trips:", error);
        throw error;
    }
}

// Update
export async function updateTrip(id: number, trip: TripType): Promise<TripType> {
    try {
        const response = await api.put<TripType>(`/trips/${id}`, trip);
        return response.data;
    } catch (error) {
        console.error("Erro ao atualizar viagem:", error);
        throw error;
    }
}

// Delete
export async function deleteTrip(id: number): Promise<void> {
    try {
        await api.delete(`/trips/${id}`);
    } catch (error) {
        console.error("Erro ao deletar viagem:", error);
        throw error;
    }
}

// Get by ID
export async function getTripById(id: number): Promise<TripType> {
    try {
        const response = await api.get<TripType>(`/trips/${id}`);
        return response.data;
    } catch (error) {
        console.error("Erro ao buscar viagem por ID:", error);
        throw error;
    }
}

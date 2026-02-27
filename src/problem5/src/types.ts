export interface Resource {
    id: string;
    name: string;
    description: string | null;
    category: string | null;
    status: string;
    created_at: string;
    updated_at: string;
}

export interface CreateResourceInput {
    name: string;
    description?: string;
    category?: string;
    status?: string;
}

export interface UpdateResourceInput {
    name?: string;
    description?: string;
    category?: string;
    status?: string;
}

export interface ListResourcesQuery {
    status?: string;
    category?: string;
    search?: string;
    page?: number;
    limit?: number;
    sort_by?: "name" | "created_at" | "updated_at";
    sort_order?: "asc" | "desc";
}

export interface PaginatedResponse<T> {
    data: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        total_pages: number;
    };
}

export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
}

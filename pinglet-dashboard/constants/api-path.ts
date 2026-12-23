export const apiPaths = {
    websites: "/api/v1/websites",
    users: "/api/v1/users",
    login: "/api/v1/auth/login",
    logout: "/api/v1/auth/logout",
    projects: "/api/v1/projects",
    widget: "/api/v1/widget",
} as const;


export type ApiPath = typeof apiPaths[keyof typeof apiPaths];
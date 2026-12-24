export interface ProjectDetailsResponse {
  id: number;
  name: string;
  unique_id: string;
  description: null;
  logo: string | null;
  banner: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  is_active: boolean;
  website: Website;
  /** Not returned by GET /project/:id — webhooks are account-level (see API.getAllWebhooks). */
  webhooks?: any[];
  category: Category;
  quiet_hours?: QuietHours | null;
  rate_limit?: RateLimit | null;
  fallback_channels?: FallbackChannels | null;
}

export interface QuietHours {
  enabled: boolean;
  start: string;
  end: string;
  timezone: string;
}

export interface RateLimit {
  enabled: boolean;
  max_per_subscriber_per_hour: number;
  max_per_subscriber_per_day: number;
}

export interface FallbackChannels {
  email?: {
    enabled: boolean;
    from_name?: string;
    template_id?: string;
  };
  sms?: {
    enabled: boolean;
    provider?: string;
  };
}


interface Website {
  id: number;
  name: string;
  tags: Array<string>;
  domain: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  pinglet_id: {
    publicKey: string
  }
}


interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: null;
  templates: any[];
}


export interface AllProjectsResponse {
  website_id?: number
  website_name?: string
  website_domain: string
  sent_notifications?: number
  total_clicked?: number
  id: number
  unique_id: string
  name: string
  created_at: string
  logo: string
  category_name: string
  category_slug: string
  subscriptions: number | string
  is_active: boolean
}

export interface ProjectConfig {
  position?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
  transition?: "fade" | "slide" | "zoom";
  branding?: {
    show: boolean;
    once: boolean;
    html: string;
  };
  sound?: {
    play: boolean;
    src: string;
    volume: number,
  };
  duration?: number;
  auto_dismiss?: boolean;
  maxVisible?: number;
  stacking?: boolean;
  dismissible?: boolean;
  pauseOnHover?: boolean;
  website?: string;
  time?: boolean;
  favicon?: boolean;
  theme?: {
    mode?: "light" | "dark" | "auto";
    customClass?: string;
    rounded?: boolean;
    shadow?: boolean;
    border?: boolean;
  };

  iconDefaults?: {
    show?: boolean;
    size?: number;
    position?: "left" | "right" | "top";
  };

  progressBar?: {
    show?: boolean;
    color?: string;
    height?: number;
  };
}


export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.2'
  }
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admin_stories": {
                  Row: {
                    "admin_avatar": string | null,"admin_name": string,"admin_user_id": string | null,"caption": string | null,"created_at": string,"expires_at": string,"id": string,"media_key": string,"media_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_avatar"?: string | null,"admin_name": string,"admin_user_id"?: string | null,"caption"?: string | null,"created_at"?: string,"expires_at": string,"id"?: string,"media_key": string,"media_type": string
                  }
                  Update: {
                    "admin_avatar"?: string | null,"admin_name"?: string,"admin_user_id"?: string | null,"caption"?: string | null,"created_at"?: string,"expires_at"?: string,"id"?: string,"media_key"?: string,"media_type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"api_providers": {
                  Row: {
                    "adapter_code": string,"api_key_secret_ref": string,"base_url": string,"created_at": string,"id": string,"is_active": boolean,"last_synced_at": string | null,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adapter_code"?: string,"api_key_secret_ref": string,"base_url": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"last_synced_at"?: string | null,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "adapter_code"?: string,"api_key_secret_ref"?: string,"base_url"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"last_synced_at"?: string | null,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"api_rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_reset_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_reset_at": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_reset_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_user_id": string | null,"created_at": string,"id": string,"metadata": Json | null,"module": string,"target_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_user_id"?: string | null,"created_at"?: string,"id"?: string,"metadata"?: Json | null,"module": string,"target_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_user_id"?: string | null,"created_at"?: string,"id"?: string,"metadata"?: Json | null,"module"?: string,"target_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"binance_pay_config": {
                  Row: {
                    "accepted_currency": string,"amount_tolerance_cents": number,"api_secret_ref": string | null,"binance_email": string | null,"id": number,"is_enabled": boolean,"last_tested_at": string | null,"ocr_enabled": boolean,"pay_id": string,"qr_image_key": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_currency"?: string,"amount_tolerance_cents"?: number,"api_secret_ref"?: string | null,"binance_email"?: string | null,"id"?: number,"is_enabled"?: boolean,"last_tested_at"?: string | null,"ocr_enabled"?: boolean,"pay_id": string,"qr_image_key"?: string | null
                  }
                  Update: {
                    "accepted_currency"?: string,"amount_tolerance_cents"?: number,"api_secret_ref"?: string | null,"binance_email"?: string | null,"id"?: number,"is_enabled"?: boolean,"last_tested_at"?: string | null,"ocr_enabled"?: boolean,"pay_id"?: string,"qr_image_key"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"casino_misiones": {
                  Row: {
                    "activa": boolean,"codigo": string,"created_at": string,"descripcion": string,"id": string,"recompensa_sb": number,"requiere_captura": boolean,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"codigo": string,"created_at"?: string,"descripcion": string,"id"?: string,"recompensa_sb": number,"requiere_captura"?: boolean,"titulo": string
                  }
                  Update: {
                    "activa"?: boolean,"codigo"?: string,"created_at"?: string,"descripcion"?: string,"id"?: string,"recompensa_sb"?: number,"requiere_captura"?: boolean,"titulo"?: string
                  }
                  Relationships: [
                    
                  ]
                },"casino_misiones_envios": {
                  Row: {
                    "created_at": string,"estado": string,"evidencia_media_key": string | null,"evidencia_texto": string | null,"id": string,"mision_id": string,"revisado_por": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"estado"?: string,"evidencia_media_key"?: string | null,"evidencia_texto"?: string | null,"id"?: string,"mision_id": string,"revisado_por"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"estado"?: string,"evidencia_media_key"?: string | null,"evidencia_texto"?: string | null,"id"?: string,"mision_id"?: string,"revisado_por"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "casino_misiones_envios_mision_id_fkey"
      columns: ["mision_id"]
isOneToOne: false
      referencedRelation: "casino_misiones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "casino_misiones_envios_revisado_por_fkey"
      columns: ["revisado_por"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "casino_misiones_envios_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"casino_premios": {
                  Row: {
                    "activo": boolean,"color_hex": string,"created_at": string,"icono": string | null,"id": number,"juego": string,"nombre": string,"peso": number,"rifa_tipo_ref": string | null,"sort_order": number,"tipo": string,"valor_sb": number
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"color_hex"?: string,"created_at"?: string,"icono"?: string | null,"id"?: number,"juego"?: string,"nombre": string,"peso": number,"rifa_tipo_ref"?: string | null,"sort_order"?: number,"tipo": string,"valor_sb"?: number
                  }
                  Update: {
                    "activo"?: boolean,"color_hex"?: string,"created_at"?: string,"icono"?: string | null,"id"?: number,"juego"?: string,"nombre"?: string,"peso"?: number,"rifa_tipo_ref"?: string | null,"sort_order"?: number,"tipo"?: string,"valor_sb"?: number
                  }
                  Relationships: [
                    
                  ]
                },"casino_sesiones_doble": {
                  Row: {
                    "created_at": string,"estado": string,"expires_at": string,"id": string,"intento_actual": number,"max_intentos": number,"monto_en_juego_sb": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"estado"?: string,"expires_at"?: string,"id"?: string,"intento_actual"?: number,"max_intentos"?: number,"monto_en_juego_sb": number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"estado"?: string,"expires_at"?: string,"id"?: string,"intento_actual"?: number,"max_intentos"?: number,"monto_en_juego_sb"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "casino_sesiones_doble_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"catalog_nodes": {
                  Row: {
                    "after_content": string | null,"available_regions": (string)[] | null,"catalog_source": string,"created_at": string,"external_provider_sku": string | null,"id": string,"image": string | null,"is_active": boolean,"is_auto_fulfillment": boolean,"is_direct_to_info": boolean,"is_tested_in_sandbox": boolean,"level_type": string,"name": string,"og_image": string | null,"parent_id": string | null,"price": number | null,"provider_id": string | null,"required_fields": Json | null,"reseller_price": number | null,"seo_description": string | null,"seo_keywords": string | null,"seo_title": string | null,"service_instructions": string | null,"slug": string,"sort_order": number,"tier_prices_usd": Json | null,"updated_at": string,"uses_stock_storage": boolean,"warning_enabled": boolean,"warning_message": string | null,"warning_title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "after_content"?: string | null,"available_regions"?: (string)[] | null,"catalog_source"?: string,"created_at"?: string,"external_provider_sku"?: string | null,"id"?: string,"image"?: string | null,"is_active"?: boolean,"is_auto_fulfillment"?: boolean,"is_direct_to_info"?: boolean,"is_tested_in_sandbox"?: boolean,"level_type": string,"name": string,"og_image"?: string | null,"parent_id"?: string | null,"price"?: number | null,"provider_id"?: string | null,"required_fields"?: Json | null,"reseller_price"?: number | null,"seo_description"?: string | null,"seo_keywords"?: string | null,"seo_title"?: string | null,"service_instructions"?: string | null,"slug": string,"sort_order"?: number,"tier_prices_usd"?: Json | null,"updated_at"?: string,"uses_stock_storage"?: boolean,"warning_enabled"?: boolean,"warning_message"?: string | null,"warning_title"?: string | null
                  }
                  Update: {
                    "after_content"?: string | null,"available_regions"?: (string)[] | null,"catalog_source"?: string,"created_at"?: string,"external_provider_sku"?: string | null,"id"?: string,"image"?: string | null,"is_active"?: boolean,"is_auto_fulfillment"?: boolean,"is_direct_to_info"?: boolean,"is_tested_in_sandbox"?: boolean,"level_type"?: string,"name"?: string,"og_image"?: string | null,"parent_id"?: string | null,"price"?: number | null,"provider_id"?: string | null,"required_fields"?: Json | null,"reseller_price"?: number | null,"seo_description"?: string | null,"seo_keywords"?: string | null,"seo_title"?: string | null,"service_instructions"?: string | null,"slug"?: string,"sort_order"?: number,"tier_prices_usd"?: Json | null,"updated_at"?: string,"uses_stock_storage"?: boolean,"warning_enabled"?: boolean,"warning_message"?: string | null,"warning_title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalog_nodes_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "catalog_nodes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "catalog_nodes_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "api_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"config_economia": {
                  Row: {
                    "categoria": string,"clave": string,"descripcion": string | null,"updated_at": string,"valor_entero": number | null,"valor_texto": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria"?: string,"clave": string,"descripcion"?: string | null,"updated_at"?: string,"valor_entero"?: number | null,"valor_texto"?: string | null
                  }
                  Update: {
                    "categoria"?: string,"clave"?: string,"descripcion"?: string | null,"updated_at"?: string,"valor_entero"?: number | null,"valor_texto"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"coupon_codes": {
                  Row: {
                    "benefit_type": string,"code_hash": string,"code_hint": string | null,"created_at": string,"current_uses": number,"discount_percent": number | null,"expires_at": string | null,"id": string,"is_active": boolean,"max_uses": number | null,"target_grade": string,"target_role": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "benefit_type": string,"code_hash": string,"code_hint"?: string | null,"created_at"?: string,"current_uses"?: number,"discount_percent"?: number | null,"expires_at"?: string | null,"id"?: string,"is_active"?: boolean,"max_uses"?: number | null,"target_grade": string,"target_role": string,"updated_at"?: string
                  }
                  Update: {
                    "benefit_type"?: string,"code_hash"?: string,"code_hint"?: string | null,"created_at"?: string,"current_uses"?: number,"discount_percent"?: number | null,"expires_at"?: string | null,"id"?: string,"is_active"?: boolean,"max_uses"?: number | null,"target_grade"?: string,"target_role"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"currencies": {
                  Row: {
                    "code": string,"country_code": string,"country_name": string,"exchange_rate_to_usd": number,"flag_emoji": string | null,"id": string,"is_active": boolean,"is_default": boolean,"name": string,"symbol": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"country_code": string,"country_name": string,"exchange_rate_to_usd": number,"flag_emoji"?: string | null,"id"?: string,"is_active"?: boolean,"is_default"?: boolean,"name": string,"symbol": string
                  }
                  Update: {
                    "code"?: string,"country_code"?: string,"country_name"?: string,"exchange_rate_to_usd"?: number,"flag_emoji"?: string | null,"id"?: string,"is_active"?: boolean,"is_default"?: boolean,"name"?: string,"symbol"?: string
                  }
                  Relationships: [
                    
                  ]
                },"moderator_permissions": {
                  Row: {
                    "allowed_modules": (string)[],"assigned_by_admin_id": string,"id": string,"is_active": boolean,"moderator_user_id": string,"rules_json": Json | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allowed_modules"?: (string)[],"assigned_by_admin_id": string,"id"?: string,"is_active"?: boolean,"moderator_user_id": string,"rules_json"?: Json | null,"updated_at"?: string
                  }
                  Update: {
                    "allowed_modules"?: (string)[],"assigned_by_admin_id"?: string,"id"?: string,"is_active"?: boolean,"moderator_user_id"?: string,"rules_json"?: Json | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_messages": {
                  Row: {
                    "body": string,"channel": string,"created_at": string,"event_key": string,"id": string,"is_read": boolean,"order_number": string | null,"recipient_id": string,"related_post_id": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"channel": string,"created_at"?: string,"event_key": string,"id"?: string,"is_read"?: boolean,"order_number"?: string | null,"recipient_id": string,"related_post_id"?: string | null,"title": string
                  }
                  Update: {
                    "body"?: string,"channel"?: string,"created_at"?: string,"event_key"?: string,"id"?: string,"is_read"?: boolean,"order_number"?: string | null,"recipient_id"?: string,"related_post_id"?: string | null,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_templates": {
                  Row: {
                    "event_key": string,"id": string,"is_active": boolean,"message_template": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_key": string,"id"?: string,"is_active"?: boolean,"message_template": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "event_key"?: string,"id"?: string,"is_active"?: boolean,"message_template"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"official_social_links": {
                  Row: {
                    "id": string,"is_active": boolean,"logo_key": string,"name": string,"sort_order": number,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"is_active"?: boolean,"logo_key": string,"name": string,"sort_order"?: number,"url": string
                  }
                  Update: {
                    "id"?: string,"is_active"?: boolean,"logo_key"?: string,"name"?: string,"sort_order"?: number,"url"?: string
                  }
                  Relationships: [
                    
                  ]
                },"order_counters": {
                  Row: {
                    "current_value": number,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "current_value"?: number,"id": string
                  }
                  Update: {
                    "current_value"?: number,"id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"orders": {
                  Row: {
                    "api_response_log": string | null,"catalog_node_id": string,"country_code": string,"coupon_id": string | null,"created_at": string,"currency_code": string,"customer_email": string,"customer_name": string,"delivered_payload_encrypted": string | null,"delivered_stock_item_id": string | null,"discount_applied": number,"exchange_rate_applied": number,"id": string,"is_auto_delivered": boolean,"is_auto_verified": boolean,"order_number": string,"payment_method": string,"payment_receipt_key": string,"payment_reference": string | null,"price": number,"product_name": string,"receipt_sha256": string | null,"service_credentials": NonNullable<Json>,"service_credentials_encrypted": string | null,"status": string,"unit_price_usd": number,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "api_response_log"?: string | null,"catalog_node_id": string,"country_code": string,"coupon_id"?: string | null,"created_at"?: string,"currency_code": string,"customer_email": string,"customer_name": string,"delivered_payload_encrypted"?: string | null,"delivered_stock_item_id"?: string | null,"discount_applied"?: number,"exchange_rate_applied"?: number,"id"?: string,"is_auto_delivered"?: boolean,"is_auto_verified"?: boolean,"order_number": string,"payment_method": string,"payment_receipt_key": string,"payment_reference"?: string | null,"price": number,"product_name": string,"receipt_sha256"?: string | null,"service_credentials"?: NonNullable<Json>,"service_credentials_encrypted"?: string | null,"status"?: string,"unit_price_usd"?: number,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "api_response_log"?: string | null,"catalog_node_id"?: string,"country_code"?: string,"coupon_id"?: string | null,"created_at"?: string,"currency_code"?: string,"customer_email"?: string,"customer_name"?: string,"delivered_payload_encrypted"?: string | null,"delivered_stock_item_id"?: string | null,"discount_applied"?: number,"exchange_rate_applied"?: number,"id"?: string,"is_auto_delivered"?: boolean,"is_auto_verified"?: boolean,"order_number"?: string,"payment_method"?: string,"payment_receipt_key"?: string,"payment_reference"?: string | null,"price"?: number,"product_name"?: string,"receipt_sha256"?: string | null,"service_credentials"?: NonNullable<Json>,"service_credentials_encrypted"?: string | null,"status"?: string,"unit_price_usd"?: number,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_catalog_node_id_fkey"
      columns: ["catalog_node_id"]
isOneToOne: false
      referencedRelation: "catalog_nodes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_coupon_id_fkey"
      columns: ["coupon_id"]
isOneToOne: false
      referencedRelation: "coupon_codes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_delivered_stock_item_id_fkey"
      columns: ["delivered_stock_item_id"]
isOneToOne: false
      referencedRelation: "stock_items"
      referencedColumns: ["id"]
    }
                  ]
                },"p2p_price_config": {
                  Row: {
                    "filters_json": NonNullable<Json>,"id": number,"modo_automatico": boolean,"tasa_mxn": number,"tasa_ves": number,"ultima_actualizacion": string
                  }
                  ComputedFields: never
                  Insert: {
                    "filters_json"?: NonNullable<Json>,"id"?: number,"modo_automatico"?: boolean,"tasa_mxn": number,"tasa_ves": number,"ultima_actualizacion"?: string
                  }
                  Update: {
                    "filters_json"?: NonNullable<Json>,"id"?: number,"modo_automatico"?: boolean,"tasa_mxn"?: number,"tasa_ves"?: number,"ultima_actualizacion"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payment_methods": {
                  Row: {
                    "currency_id": string,"id": string,"instructions": string | null,"is_active": boolean,"is_auto_binance": boolean,"name": string,"payment_details": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "currency_id": string,"id"?: string,"instructions"?: string | null,"is_active"?: boolean,"is_auto_binance"?: boolean,"name": string,"payment_details"?: NonNullable<Json>
                  }
                  Update: {
                    "currency_id"?: string,"id"?: string,"instructions"?: string | null,"is_active"?: boolean,"is_auto_binance"?: boolean,"name"?: string,"payment_details"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_methods_currency_id_fkey"
      columns: ["currency_id"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["id"]
    }
                  ]
                },"post_comments": {
                  Row: {
                    "content": string,"created_at": string,"id": string,"post_id": string,"user_id": string,"user_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"id"?: string,"post_id": string,"user_id": string,"user_name": string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"id"?: string,"post_id"?: string,"user_id"?: string,"user_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "social_posts"
      referencedColumns: ["id"]
    }
                  ]
                },"post_likes": {
                  Row: {
                    "created_at": string,"id": string,"post_id": string,"user_id": string,"user_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"post_id": string,"user_id": string,"user_name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"post_id"?: string,"user_id"?: string,"user_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_likes_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "social_posts"
      referencedColumns: ["id"]
    }
                  ]
                },"provider_products": {
                  Row: {
                    "available_regions": (string)[] | null,"external_product_id": string,"game_id": string | null,"game_name": string | null,"id": string,"in_stock": boolean,"is_approved_to_catalog": boolean,"linked_catalog_node_id": string | null,"list_price": number | null,"name": string,"provider_cost": number,"provider_id": string,"provider_status": string,"required_fields": NonNullable<Json>,"section": string | null,"store_price": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "available_regions"?: (string)[] | null,"external_product_id": string,"game_id"?: string | null,"game_name"?: string | null,"id"?: string,"in_stock"?: boolean,"is_approved_to_catalog"?: boolean,"linked_catalog_node_id"?: string | null,"list_price"?: number | null,"name": string,"provider_cost": number,"provider_id": string,"provider_status"?: string,"required_fields"?: NonNullable<Json>,"section"?: string | null,"store_price"?: number | null
                  }
                  Update: {
                    "available_regions"?: (string)[] | null,"external_product_id"?: string,"game_id"?: string | null,"game_name"?: string | null,"id"?: string,"in_stock"?: boolean,"is_approved_to_catalog"?: boolean,"linked_catalog_node_id"?: string | null,"list_price"?: number | null,"name"?: string,"provider_cost"?: number,"provider_id"?: string,"provider_status"?: string,"required_fields"?: NonNullable<Json>,"section"?: string | null,"store_price"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "provider_products_linked_catalog_node_id_fkey"
      columns: ["linked_catalog_node_id"]
isOneToOne: false
      referencedRelation: "catalog_nodes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "provider_products_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "api_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"updated_at": string,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"updated_at"?: string,"user_agent"?: string | null,"user_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"updated_at"?: string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: []
                },"rifa_boletos": {
                  Row: {
                    "costo_pagado_sb": number,"created_at": string,"id": string,"numero_boleto": number,"origen": string,"rifa_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "costo_pagado_sb"?: number,"created_at"?: string,"id"?: string,"numero_boleto": number,"origen"?: string,"rifa_id": string,"user_id": string
                  }
                  Update: {
                    "costo_pagado_sb"?: number,"created_at"?: string,"id"?: string,"numero_boleto"?: number,"origen"?: string,"rifa_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rifa_boletos_rifa_id_fkey"
      columns: ["rifa_id"]
isOneToOne: false
      referencedRelation: "rifas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rifa_boletos_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"rifas": {
                  Row: {
                    "boleto_ganador": number | null,"costo_boleto_sb": number,"created_at": string,"estado": string,"fecha_cierre": string,"ganador_nombre_publico": string | null,"ganador_user_id": string | null,"id": string,"limite_por_usuario": number | null,"maximo_boletos": number | null,"minimo_boletos": number,"premio_descripcion": string,"tipo": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "boleto_ganador"?: number | null,"costo_boleto_sb": number,"created_at"?: string,"estado"?: string,"fecha_cierre": string,"ganador_nombre_publico"?: string | null,"ganador_user_id"?: string | null,"id"?: string,"limite_por_usuario"?: number | null,"maximo_boletos"?: number | null,"minimo_boletos"?: number,"premio_descripcion": string,"tipo": string,"titulo": string
                  }
                  Update: {
                    "boleto_ganador"?: number | null,"costo_boleto_sb"?: number,"created_at"?: string,"estado"?: string,"fecha_cierre"?: string,"ganador_nombre_publico"?: string | null,"ganador_user_id"?: string | null,"id"?: string,"limite_por_usuario"?: number | null,"maximo_boletos"?: number | null,"minimo_boletos"?: number,"premio_descripcion"?: string,"tipo"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rifas_ganador_user_id_fkey"
      columns: ["ganador_user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"sandbox_test_runs": {
                  Row: {
                    "catalog_node_id": string | null,"created_at": string,"executed_by_user_id": string | null,"id": string,"latency_ms": number | null,"overall_status": string | null,"payment_verifier_code": string | null,"provider_id": string | null,"response_log": Json | null,"step1_status": string | null,"step2_status": string | null,"test_input_payload": Json | null,"test_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "catalog_node_id"?: string | null,"created_at"?: string,"executed_by_user_id"?: string | null,"id"?: string,"latency_ms"?: number | null,"overall_status"?: string | null,"payment_verifier_code"?: string | null,"provider_id"?: string | null,"response_log"?: Json | null,"step1_status"?: string | null,"step2_status"?: string | null,"test_input_payload"?: Json | null,"test_type": string
                  }
                  Update: {
                    "catalog_node_id"?: string | null,"created_at"?: string,"executed_by_user_id"?: string | null,"id"?: string,"latency_ms"?: number | null,"overall_status"?: string | null,"payment_verifier_code"?: string | null,"provider_id"?: string | null,"response_log"?: Json | null,"step1_status"?: string | null,"step2_status"?: string | null,"test_input_payload"?: Json | null,"test_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sandbox_test_runs_catalog_node_id_fkey"
      columns: ["catalog_node_id"]
isOneToOne: false
      referencedRelation: "catalog_nodes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sandbox_test_runs_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "api_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"site_settings": {
                  Row: {
                    "brand_name": string,"favicon_key": string | null,"hero_button_link": string | null,"hero_button_text": string | null,"hero_image_key": string | null,"hero_subtitle": string | null,"hero_title": string | null,"id": string,"logo_key": string | null,"page_background_color": string | null,"page_background_gradient": string | null,"page_background_image_key": string | null,"page_bg_type": string | null,"primary_button_bg": string | null,"primary_button_hover": string | null,"primary_button_text": string | null,"secondary_button_bg": string | null,"secondary_button_text": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_name": string,"favicon_key"?: string | null,"hero_button_link"?: string | null,"hero_button_text"?: string | null,"hero_image_key"?: string | null,"hero_subtitle"?: string | null,"hero_title"?: string | null,"id"?: string,"logo_key"?: string | null,"page_background_color"?: string | null,"page_background_gradient"?: string | null,"page_background_image_key"?: string | null,"page_bg_type"?: string | null,"primary_button_bg"?: string | null,"primary_button_hover"?: string | null,"primary_button_text"?: string | null,"secondary_button_bg"?: string | null,"secondary_button_text"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "brand_name"?: string,"favicon_key"?: string | null,"hero_button_link"?: string | null,"hero_button_text"?: string | null,"hero_image_key"?: string | null,"hero_subtitle"?: string | null,"hero_title"?: string | null,"id"?: string,"logo_key"?: string | null,"page_background_color"?: string | null,"page_background_gradient"?: string | null,"page_background_image_key"?: string | null,"page_bg_type"?: string | null,"primary_button_bg"?: string | null,"primary_button_hover"?: string | null,"primary_button_text"?: string | null,"secondary_button_bg"?: string | null,"secondary_button_text"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"social_posts": {
                  Row: {
                    "comments_count": number,"created_at": string,"customer_display_name": string,"delivery_badge": string | null,"id": string,"likes_count": number,"order_number": string,"product_image": string | null,"product_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comments_count"?: number,"created_at"?: string,"customer_display_name": string,"delivery_badge"?: string | null,"id"?: string,"likes_count"?: number,"order_number": string,"product_image"?: string | null,"product_name": string
                  }
                  Update: {
                    "comments_count"?: number,"created_at"?: string,"customer_display_name"?: string,"delivery_badge"?: string | null,"id"?: string,"likes_count"?: number,"order_number"?: string,"product_image"?: string | null,"product_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"soul_bits_movimientos": {
                  Row: {
                    "created_at": string,"descripcion": string | null,"id": string,"metadata": Json | null,"monto_sb": number,"saldo_despues": number,"saldo_tipo": string,"tipo": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"descripcion"?: string | null,"id"?: string,"metadata"?: Json | null,"monto_sb": number,"saldo_despues"?: number,"saldo_tipo"?: string,"tipo": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"descripcion"?: string | null,"id"?: string,"metadata"?: Json | null,"monto_sb"?: number,"saldo_despues"?: number,"saldo_tipo"?: string,"tipo"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "soul_bits_movimientos_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"stock_items": {
                  Row: {
                    "catalog_node_id": string,"created_at": string,"delivered_at": string | null,"delivered_order_number": string | null,"id": string,"notes": string | null,"payload_encrypted": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "catalog_node_id": string,"created_at"?: string,"delivered_at"?: string | null,"delivered_order_number"?: string | null,"id"?: string,"notes"?: string | null,"payload_encrypted": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "catalog_node_id"?: string,"created_at"?: string,"delivered_at"?: string | null,"delivered_order_number"?: string | null,"id"?: string,"notes"?: string | null,"payload_encrypted"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_items_catalog_node_id_fkey"
      columns: ["catalog_node_id"]
isOneToOne: false
      referencedRelation: "catalog_nodes"
      referencedColumns: ["id"]
    }
                  ]
                },"support_messages": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"is_read": boolean,"media_key": string | null,"sender_name": string,"sender_role": string,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"is_read"?: boolean,"media_key"?: string | null,"sender_name": string,"sender_role": string,"ticket_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"is_read"?: boolean,"media_key"?: string | null,"sender_name"?: string,"sender_role"?: string,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_messages_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "support_tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"support_tags": {
                  Row: {
                    "code": string,"description": string | null,"id": string,"is_active": boolean,"is_auth_entry": boolean,"label": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"is_auth_entry"?: boolean,"label": string,"sort_order"?: number
                  }
                  Update: {
                    "code"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"is_auth_entry"?: boolean,"label"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"support_tickets": {
                  Row: {
                    "created_at": string,"id": string,"last_message_preview": string | null,"order_number": string | null,"status": string,"tag_code": string,"tag_label": string,"unread_by_admin": number,"unread_by_user": number,"updated_at": string,"user_id": string,"user_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_message_preview"?: string | null,"order_number"?: string | null,"status"?: string,"tag_code": string,"tag_label": string,"unread_by_admin"?: number,"unread_by_user"?: number,"updated_at"?: string,"user_id": string,"user_name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_message_preview"?: string | null,"order_number"?: string | null,"status"?: string,"tag_code"?: string,"tag_label"?: string,"unread_by_admin"?: number,"unread_by_user"?: number,"updated_at"?: string,"user_id"?: string,"user_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tier_price_rules": {
                  Row: {
                    "catalog_node_id": string,"currency_code": string,"id": string,"is_fixed_local": boolean,"percent_delta": number | null,"price_usd": number,"pricing_mode": string,"target_grade": string,"target_role": string,"updated_at": string,"updated_by_admin_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "catalog_node_id": string,"currency_code"?: string,"id"?: string,"is_fixed_local"?: boolean,"percent_delta"?: number | null,"price_usd": number,"pricing_mode"?: string,"target_grade": string,"target_role": string,"updated_at"?: string,"updated_by_admin_id": string
                  }
                  Update: {
                    "catalog_node_id"?: string,"currency_code"?: string,"id"?: string,"is_fixed_local"?: boolean,"percent_delta"?: number | null,"price_usd"?: number,"pricing_mode"?: string,"target_grade"?: string,"target_role"?: string,"updated_at"?: string,"updated_by_admin_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tier_price_rules_catalog_node_id_fkey"
      columns: ["catalog_node_id"]
isOneToOne: false
      referencedRelation: "catalog_nodes"
      referencedColumns: ["id"]
    }
                  ]
                },"user_profiles": {
                  Row: {
                    "age": number | null,"assigned_by_admin_id": string | null,"base_role": string,"country_code": string | null,"created_at": string,"display_name": string,"fixed_price_enabled": boolean,"linked_coupon_id": string | null,"nickname": string | null,"racha_dia": number,"racha_doble_o_nada": number,"soul_bits": number,"soul_bits_bono": number,"tier_grade": string,"ultimo_checkin": string | null,"updated_at": string,"user_id": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "age"?: number | null,"assigned_by_admin_id"?: string | null,"base_role"?: string,"country_code"?: string | null,"created_at"?: string,"display_name": string,"fixed_price_enabled"?: boolean,"linked_coupon_id"?: string | null,"nickname"?: string | null,"racha_dia"?: number,"racha_doble_o_nada"?: number,"soul_bits"?: number,"soul_bits_bono"?: number,"tier_grade"?: string,"ultimo_checkin"?: string | null,"updated_at"?: string,"user_id": string,"whatsapp"?: string | null
                  }
                  Update: {
                    "age"?: number | null,"assigned_by_admin_id"?: string | null,"base_role"?: string,"country_code"?: string | null,"created_at"?: string,"display_name"?: string,"fixed_price_enabled"?: boolean,"linked_coupon_id"?: string | null,"nickname"?: string | null,"racha_dia"?: number,"racha_doble_o_nada"?: number,"soul_bits"?: number,"soul_bits_bono"?: number,"tier_grade"?: string,"ultimo_checkin"?: string | null,"updated_at"?: string,"user_id"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_profiles_linked_coupon_id_fkey"
      columns: ["linked_coupon_id"]
isOneToOne: false
      referencedRelation: "coupon_codes"
      referencedColumns: ["id"]
    }
                  ]
                },"verified_binance_tx": {
                  Row: {
                    "amount_detected": number,"client_ip": unknown,"created_at": string,"currency": string,"flow_type": string,"id": string,"order_number": string | null,"raw_metadata": Json | null,"source_type": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_detected": number,"client_ip"?: unknown,"created_at"?: string,"currency": string,"flow_type": string,"id": string,"order_number"?: string | null,"raw_metadata"?: Json | null,"source_type": string,"status": string,"user_id": string
                  }
                  Update: {
                    "amount_detected"?: number,"client_ip"?: unknown,"created_at"?: string,"currency"?: string,"flow_type"?: string,"id"?: string,"order_number"?: string | null,"raw_metadata"?: Json | null,"source_type"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"virtual_currency_recharges": {
                  Row: {
                    "amount_usd": number,"created_at": string,"exchange_rate_applied": number,"id": string,"paid_currency_code": string,"paid_local_amount": number,"payment_method": string,"payment_receipt_key": string,"payment_reference": string | null,"reviewed_by": string | null,"status": string,"target_currency": string,"user_id": string,"user_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_usd": number,"created_at"?: string,"exchange_rate_applied"?: number,"id"?: string,"paid_currency_code": string,"paid_local_amount": number,"payment_method": string,"payment_receipt_key": string,"payment_reference"?: string | null,"reviewed_by"?: string | null,"status"?: string,"target_currency": string,"user_id": string,"user_name": string
                  }
                  Update: {
                    "amount_usd"?: number,"created_at"?: string,"exchange_rate_applied"?: number,"id"?: string,"paid_currency_code"?: string,"paid_local_amount"?: number,"payment_method"?: string,"payment_receipt_key"?: string,"payment_reference"?: string | null,"reviewed_by"?: string | null,"status"?: string,"target_currency"?: string,"user_id"?: string,"user_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "virtual_currency_recharges_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "virtual_currency_recharges_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"wallet_balances": {
                  Row: {
                    "balance_usd": number,"last_deposit_tx_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "balance_usd"?: number,"last_deposit_tx_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "balance_usd"?: number,"last_deposit_tx_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"wallet_transactions": {
                  Row: {
                    "amount_usd": number,"balance_after": number,"balance_before": number,"created_at": string,"id": string,"notes": string | null,"reference_id": string | null,"tx_type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_usd": number,"balance_after": number,"balance_before": number,"created_at"?: string,"id"?: string,"notes"?: string | null,"reference_id"?: string | null,"tx_type": string,"user_id": string
                  }
                  Update: {
                    "amount_usd"?: number,"balance_after"?: number,"balance_before"?: number,"created_at"?: string,"id"?: string,"notes"?: string | null,"reference_id"?: string | null,"tx_type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "abrir_caja_misteriosa":
{ Args: { "p_nivel": string }; Returns: Json
                           },
"admin_ajustar_moneda_virtual":
{ Args: { "p_moneda": string,"p_monto_decimal": number,"p_motivo": string,"p_subtipo": string,"p_target_user_id": string }; Returns: Json
                           },
"aprobar_recarga_moneda_virtual":
{ Args: { "p_recharge_id": string }; Returns: Json
                           },
"assert_casino_available":
{ Args: { "p_uid": string }; Returns: undefined
                           },
"check_rate_limit":
{ Args: { "p_key": string,"p_max_hits": number,"p_window_seconds": number }; Returns: boolean
                           },
"consume_coupon_use":
{ Args: { "p_coupon_id": string }; Returns: boolean
                           },
"comprar_boleto_rifa":
{ Args: { "p_numero_boleto": number,"p_rifa_id": string }; Returns: Json
                           },
"convertir_coins_a_bits":
{ Args: { "p_amount_usd": number }; Returns: Json
                           },
"debit_user_sb_locked":
{ Args: { "p_cost": number,"p_desc": string,"p_meta"?: Json,"p_tipo": string,"p_uid": string }; Returns: {
              "new_bono": number,"new_sb": number
            }[]
                           },
"debit_wallet_for_order":
{ Args: { "p_amount_usd": number,"p_order_number": string,"p_user_id": string }; Returns: {
              "new_balance_usd": number,"success": boolean
            }[]
                           },
"dispatch_stock_item":
{ Args: { "p_catalog_node_id": string,"p_order_number": string }; Returns: {
              "payload_encrypted": string,"stock_item_id": string
            }[]
                           },
"get_user_role":
{ Args: { "p_uid"?: string }; Returns: string
                           },
"girar_ruleta":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"grant_free_raffle_ticket":
{ Args: { "p_origen": string,"p_rifa_tipo": string,"p_uid": string }; Returns: number
                           },
"has_moderator_permission":
{ Args: { "p_module": string,"p_uid"?: string }; Returns: boolean
                           },
"is_staff":
{ Args: { "p_uid"?: string }; Returns: boolean
                           },
"is_super_admin":
{ Args: { "p_uid"?: string }; Returns: boolean
                           },
"jugar_doble_o_nada":
{ Args: { "p_eleccion": string,"p_sesion_id": string }; Returns: Json
                           },
"jugar_raspadito":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"mask_public_name":
{ Args: { "p_name": string }; Returns: string
                           },
"next_order_number":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"pick_weighted_prize":
{ Args: { "p_juego": string }; Returns: {
              "prize_id": number,"prize_index": number
            }[]
                           },
"reclamar_checkin_diario":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"redeem_binance_tx":
{ Args: { "p_amount_detected": number,"p_client_ip": unknown,"p_currency": string,"p_flow_type": string,"p_order_number": string,"p_raw_metadata"?: Json,"p_source_type": string,"p_tx_id": string,"p_user_id": string }; Returns: {
              "new_balance_usd": number,"redeemed": boolean
            }[]
                           },
"reembolsar_rifa":
{ Args: { "p_rifa_id": string }; Returns: Json
                           },
"sortear_rifa":
{ Args: { "p_rifa_id": string }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const

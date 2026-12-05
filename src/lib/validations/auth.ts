import { z } from "zod";

export const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(9, "Số điện thoại không hợp lệ")
    .max(15, "Số điện thoại không hợp lệ"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
  rememberMe: z.boolean().optional().default(false),
});

export const adminLoginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Tên đăng nhập phải có ít nhất 3 ký tự")
    .max(50, "Tên đăng nhập quá dài"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
});

export const unifiedLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Vui lòng nhập số điện thoại hoặc tên đăng nhập")
    .max(50, "Thông tin đăng nhập quá dài"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
  next: z.string().max(512).nullish().catch(null),
  rememberMe: z.boolean().optional().default(false),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type UnifiedLoginInput = z.infer<typeof unifiedLoginSchema>;

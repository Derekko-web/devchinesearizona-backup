import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/types';

export function authMetadata(locale: Locale): Metadata {
  return buildMetadata({
    title: locale === 'zh' ? '商家與供稿帳號 | ChineseArizona' : 'Owner & Contributor Account | ChineseArizona',
    description:
      locale === 'zh'
        ? '用 email／密碼或 Google 登入商家 / 供稿帳號，並回到你原本的認領、發文、儲存或後台流程。'
        : 'Log in with email/password or Google for owner and contributor actions, then return to the claim, posting, saved-item, or dashboard flow you started.',
    path: '/auth',
    locale,
    noIndex: true,
  });
}

export function resetPasswordMetadata(locale: Locale): Metadata {
  return buildMetadata({
    title: locale === 'zh' ? '重設密碼 | ChineseArizona' : 'Reset Password | ChineseArizona',
    description:
      locale === 'zh'
        ? '要求重設密碼信件，或在驗證後直接設定新的帳號密碼。'
        : 'Request a password reset email or set a new password after opening your recovery link.',
    path: '/auth/reset-password',
    locale,
    noIndex: true,
  });
}

export function dashboardMetadata(locale: Locale): Metadata {
  return buildMetadata({
    title: locale === 'zh' ? '後台 | ChineseArizona' : 'Dashboard | ChineseArizona',
    description:
      locale === 'zh'
        ? '管理商家、認領與帳號活動。'
        : 'Manage listings, claims, and account activity.',
    path: '/dashboard',
    locale,
    noIndex: true,
  });
}

export function profileSettingsMetadata(locale: Locale): Metadata {
  return buildMetadata({
    title: locale === 'zh' ? '編輯個人資料 | ChineseArizona' : 'Edit Your Profile | ChineseArizona',
    description:
      locale === 'zh'
        ? '更新你的站內名稱、個人簡介、頭像連結，以及帳號 email / 密碼設定。'
        : 'Update your public handle, profile details, avatar, and account email or password settings.',
    path: '/dashboard/profile',
    locale,
    noIndex: true,
  });
}

export function adminMetadata(locale: Locale): Metadata {
  return buildMetadata({
    title: locale === 'zh' ? '管理與審核中心 | ChineseArizona' : 'Admin & Moderation Center | ChineseArizona',
    description:
      locale === 'zh'
        ? '整合檢舉、認領與社群風險管理的管理中心。'
        : 'Admin surface for moderation, claim review, and community risk management.',
    path: '/admin',
    locale,
    noIndex: true,
  });
}

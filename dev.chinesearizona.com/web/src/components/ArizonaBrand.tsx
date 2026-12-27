import Image from 'next/image';
import Link from 'next/link';
import { withLocale } from '@/lib/routing';
import type { Locale } from '@/lib/types';
import styles from './ArizonaChrome.module.css';

export function ArizonaBrand({ locale }: { locale: Locale }) {
  return (
    <Link href={withLocale(locale, '/')} className={styles.brand}>
      <Image src="/brand/chinesearizona-logo.png" alt="" width={44} height={44} loading="eager" />
      <span>
        <strong lang="en">Chinese<span>Arizona</span></strong>
        <span lang="zh-Hant">亞利桑那華人</span>
      </span>
    </Link>
  );
}

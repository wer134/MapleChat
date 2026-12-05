// App 기본 렌더 테스트
import { render, screen } from '@testing-library/react';
import App from './App';

test('캐릭터 검색과 채팅 시작 안내를 표시한다', () => {
  render(<App />);
  expect(screen.getByPlaceholderText('Enter character name')).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Search', exact: true })).toBeEnabled();
  expect(screen.getByRole('button', { name: '캐릭터 비교' })).toBeInTheDocument();
  expect(screen.getByText('캐릭터를 먼저 검색하세요')).toBeInTheDocument();
});

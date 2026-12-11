// Задание: найти минимум двух чисел (через указатели)
// Прототип: void min(int* a, int* b, int* result)

#include <iostream>

using namespace std;

// Функция находит минимум из двух чисел.
// a, b      - указатели на исходные числа (читаем значения через *)
// result    - указатель на переменную, куда запишем ответ
void min(int* a, int* b, int* result) {
    // Проверка на nullptr перед разыменованием
    if (a == nullptr || b == nullptr || result == nullptr) {
        return;
    }
    // *a и *b - значения по адресам; сравниваем значения, а не адреса
    if (*a < *b) {
        *result = *a;   // запись ответа по адресу result
    } else {
        *result = *b;
    }
}

int main() {
    int x = 0;
    int y = 0;
    int res = 0;

    cout << "Введите два целых числа: ";
    cin >> x >> y;

    int* ptrX = &x;       // ptrX хранит адрес переменной x
    int* ptrY = &y;       // ptrY хранит адрес переменной y
    int* ptrRes = &res;   // ptrRes хранит адрес переменной res

    cout << "Адрес x = " << ptrX << ", значение x = " << *ptrX << endl;
    cout << "Адрес y = " << ptrY << ", значение y = " << *ptrY << endl;

    min(ptrX, ptrY, ptrRes);

    cout << "Минимум = " << res << endl;
    cout << "Адрес res = " << ptrRes << endl;

    // Демонстрация защиты от nullptr: функция просто вернётся, res не изменится
    int* nullPtr = nullptr;
    min(nullPtr, ptrY, ptrRes);
    cout << "После вызова с nullptr res = " << res << " (не изменился)" << endl;

    return 0;
}

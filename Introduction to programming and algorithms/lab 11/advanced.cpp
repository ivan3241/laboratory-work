// Задание: сравнить время доступа к массиву через индексацию
//          и через указатель (для больших массивов).
// Также демонстрируются: int**, указатель на функцию,
// const int* и int* const, связь arr[i] и *(arr + i).

#include <iostream>
#include <chrono>
#include <vector>
#include <cstddef>

using namespace std;

// Сумма через индексацию
long long sumIndex(const int* arr, size_t n) {
    long long s = 0;
    for (size_t i = 0; i < n; i++) {
        s += arr[i];
    }
    return s;
}

// Сумма через движущийся указатель
long long sumPointer(const int* arr, size_t n) {
    long long s = 0;
    const int* end = arr + n;
    for (const int* p = arr; p != end; p++) {
        s += *p;
    }
    return s;
}

// Выделение памяти внутри функции с возвратом через int**
void allocateArray(int** out, size_t n) {
    if (out == nullptr) return;
    *out = new int[n];                   // меняем указатель вызывающего кода
    for (size_t i = 0; i < n; i++) {
        (*out)[i] = static_cast<int>(i % 100);
    }
}

// Замер времени: принимает указатель на функцию-сумматор
double measure(long long (*func)(const int*, size_t),
               const int* arr, size_t n, int repeats, long long* sinkOut) {
    long long sink = 0;
    auto t1 = chrono::steady_clock::now();
    for (int r = 0; r < repeats; r++) {
        sink += func(arr, n);
    }
    auto t2 = chrono::steady_clock::now();
    *sinkOut = sink;                     // результат нужен, чтобы компилятор не выкинул цикл
    return chrono::duration<double, milli>(t2 - t1).count();
}

int main() {
    cout << "=== 1. Связь arr[i] и *(arr + i) ===" << endl;
    int small[5] = {10, 20, 30, 40, 50};
    for (int i = 0; i < 5; i++) {
        cout << "arr[" << i << "] = " << small[i]
                  << ", *(arr + " << i << ") = " << *(small + i)
                  << ", &arr[i] == arr + i: " << ((&small[i] == small + i) ? "да" : "нет")
                  << endl;
    }

    cout << "\n=== 2. const int* и int* const ===" << endl;
    int x = 1, y = 2;
    const int* ptrToConst = &x;   // значение менять нельзя, адрес можно
    ptrToConst = &y;
    int* const constPtr = &x;     // адрес менять нельзя, значение можно
    *constPtr = 5;
    cout << "*ptrToConst = " << *ptrToConst << ", x через constPtr = " << *constPtr << endl;

    cout << "\n=== 3. Сравнение скорости (индексация и указатель) ===" << endl;
    const size_t N = 50000000;      // 50 млн элементов (~200 МБ)
    const int REPEATS = 5;

    int* big = nullptr;
    allocateArray(&big, N);              // выделение через int**
    if (big == nullptr) {
        cout << "Не удалось выделить память" << endl;
        return 1;
    }

    long long s1 = 0, s2 = 0;
    // Прогрев кэша/страниц
    measure(sumPointer, big, N, 1, &s2);

    double tIdx = measure(sumIndex, big, N, REPEATS, &s1);
    double tPtr = measure(sumPointer, big, N, REPEATS, &s2);

    cout << "Элементов: " << N << ", повторов: " << REPEATS << endl;
    cout << "Индексация arr[i]:  " << tIdx << " мс" << endl;
    cout << "Указатель *p++:     " << tPtr << " мс" << endl;
    cout << "Суммы совпадают: " << (s1 == s2 ? "да" : "нет") << " (" << s1 << ")" << endl;

    delete[] big;                        // освобождаем память
    big = nullptr;                       // защита от висячего указателя
    return 0;
}

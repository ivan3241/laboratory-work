// Задание: сдвинуть массив циклически влево на 1
// Прототип: void shiftLeft(int* arr, int size)
// Дополнительно: возврат указателя из функции (findMax) и
// вычисление количества элементов через разность указателей.
#include <iostream>

using namespace std;

// Печать массива движущимся указателем (без индексации [])
void printArray(const int* arr, int size) {
    if (arr == nullptr || size <= 0) {
        cout << "(пустой массив)" << endl;
        return;
    }
    const int* end = arr + size;           // указатель на позицию за последним элементом
    for (const int* p = arr; p < end; p++) {
        cout << *p << " ";
    }
    cout << endl;
}

// Циклический сдвиг влево на 1:
// [1 2 3 4 5] -> [2 3 4 5 1]
void shiftLeft(int* arr, int size) {
    if (arr == nullptr || size <= 1) {     // nullptr или нечего сдвигать
        return;
    }
    int first = *arr;                      // запоминаем первый элемент
    int* last = arr + size - 1;            // указатель на последний элемент
    for (int* p = arr; p < last; p++) {
        *p = *(p + 1);                     // каждый элемент заменяем следующим
    }
    *last = first;                         // первый уходит в конец
}

// Возвращает указатель на максимальный элемент (или nullptr)
int* findMax(int* arr, int size) {
    if (arr == nullptr || size <= 0) {
        return nullptr;
    }
    int* maxPtr = arr;
    for (int* p = arr + 1; p < arr + size; p++) {
        if (*p > *maxPtr) {
            maxPtr = p;
        }
    }
    return maxPtr;
}

int main() {
    int arr[] = {1, 2, 3, 4, 5, 6, 7};
    int* begin = arr;
    int* end = arr + sizeof(arr) / sizeof(arr[0]);
    int size = static_cast<int>(end - begin);   // разность указателей = число элементов

    cout << "=== Тест 1: обычный массив ===" << endl;
    cout << "Размер (end - begin) = " << size << endl;
    cout << "До сдвига:    ";
    printArray(arr, size);
    shiftLeft(arr, size);
    cout << "После сдвига: ";
    printArray(arr, size);

    int* maxPtr = findMax(arr, size);
    if (maxPtr != nullptr) {
        cout << "Максимум = " << *maxPtr << ", позиция = " << (maxPtr - arr) << endl;
    }

    cout << "\n=== Тест 2: один элемент ===" << endl;
    int one[] = {42};
    shiftLeft(one, 1);
    printArray(one, 1);

    cout << "\n=== Тест 3: два элемента ===" << endl;
    int two[] = {10, 20};
    shiftLeft(two, 2);
    printArray(two, 2);

    cout << "\n=== Тест 4: nullptr и нулевой размер ===" << endl;
    shiftLeft(nullptr, 5);
    shiftLeft(arr, 0);
    printArray(nullptr, 0);
    cout << "Падения нет" << endl;

    cout << "\n=== Тест 5: семь сдвигов возвращают исходный массив ===" << endl;
    int cyc[] = {1, 2, 3, 4, 5, 6, 7};
    for (int i = 0; i < 7; i++) {
        shiftLeft(cyc, 7);
    }
    printArray(cyc, 7);

    return 0;
}
